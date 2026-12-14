import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth";
import { syncStudentSubjectInternal } from "../src/services/internal-marks.service";
import { syncStudentSubjectRisk } from "../src/services/risk-engine.service";
import { generateStudentSubjectAnalytics } from "../src/services/analytics.service";
import { issueCertificateIfEligible } from "../src/services/certificate.service";

if (!process.env.DATABASE_URL) {
  const envPath = path.resolve(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed.slice(eq + 1).trim().replace(/^"(.*)"$/, "$1");
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

const prisma = new PrismaClient(
  process.env.DIRECT_URL
    ? { datasources: { db: { url: process.env.DIRECT_URL } } }
    : undefined
);

async function main() {
  console.log("Seeding AssessFlowAI (AR2025-UG(Affl.)) database...");

  // 1. Academic Settings
  await prisma.academicSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      institutionName: "AssessFlowAI Institute of Engineering & Technology",
      regulationCode: "AR2025-UG(Affl.)",
      academicYear: "2025-2026",
      activeSemesterType: "ODD",
      minAttendancePct: 80,
      condonationMinPct: 70,
      attendanceMode: "PROPORTIONAL",
      defaultWeights: {
        assignment: 8,
        quiz: 8,
        caseStudy: 8,
        lab: 8,
        attendance: 8,
      },
      riskThresholds: {
        attendanceWarning: 80,
        marksWarningPct: 55,
        missingAssignmentsLimit: 2,
      },
    },
  });

  // 2. Demo Users (clearly labeled for testing; passwords hashed with scrypt)
  const adminUser = await prisma.user.upsert({
    where: { email: "admin@assessflow.edu" },
    update: {},
    create: {
      email: "admin@assessflow.edu",
      name: "Dr. R. Subramanian",
      passwordHash: hashPassword("Admin@1234"),
      role: "ADMIN",
      phone: "+91-98400-10001",
    },
  });

  const hodCseUser = await prisma.user.upsert({
    where: { email: "hod.cse@assessflow.edu" },
    update: {},
    create: {
      email: "hod.cse@assessflow.edu",
      name: "Dr. Lakshmi Narayanan",
      passwordHash: hashPassword("Hod@12345"),
      role: "HOD",
      phone: "+91-98400-10002",
    },
  });

  const hodEceUser = await prisma.user.upsert({
    where: { email: "hod.ece@assessflow.edu" },
    update: {},
    create: {
      email: "hod.ece@assessflow.edu",
      name: "Dr. S. Venkatesh",
      passwordHash: hashPassword("Hod@12345"),
      role: "HOD",
      phone: "+91-98400-10003",
    },
  });

  // 3. Departments
  const cseDept = await prisma.department.upsert({
    where: { code: "CS" },
    update: { hodId: hodCseUser.id },
    create: {
      code: "CS",
      name: "Computer Science & Engineering",
      description: "B.E. Computer Science and Engineering (AR2025 Affiliated)",
      hodId: hodCseUser.id,
    },
  });

  const eceDept = await prisma.department.upsert({
    where: { code: "EC" },
    update: { hodId: hodEceUser.id },
    create: {
      code: "EC",
      name: "Electronics & Communication Engineering",
      description: "B.E. Electronics and Communication Engineering (AR2025 Affiliated)",
      hodId: hodEceUser.id,
    },
  });

  await prisma.department.upsert({
    where: { code: "IT" },
    update: {},
    create: {
      code: "IT",
      name: "Information Technology",
      description: "B.Tech. Information Technology (AR2025 Affiliated)",
    },
  });

  // 4. Courses (Degree Programmes)
  const cseCourse = await prisma.course.upsert({
    where: { code: "BE-CSE-2025" },
    update: {},
    create: {
      code: "BE-CSE-2025",
      title: "B.E. Computer Science and Engineering",
      degreeType: "B.E.",
      regulation: "AR2025-UG(Affl.)",
      totalCredits: 162,
      departmentId: cseDept.id,
    },
  });

  const eceCourse = await prisma.course.upsert({
    where: { code: "BE-ECE-2025" },
    update: {},
    create: {
      code: "BE-ECE-2025",
      title: "B.E. Electronics and Communication Engineering",
      degreeType: "B.E.",
      regulation: "AR2025-UG(Affl.)",
      totalCredits: 160,
      departmentId: eceDept.id,
    },
  });

  // 5. Teachers
  const teacher1User = await prisma.user.upsert({
    where: { email: "faculty.ananya@assessflow.edu" },
    update: {},
    create: {
      email: "faculty.ananya@assessflow.edu",
      name: "Prof. Ananya Krishnan",
      passwordHash: hashPassword("Teacher@123"),
      role: "TEACHER",
      phone: "+91-98400-20001",
    },
  });

  const teacher2User = await prisma.user.upsert({
    where: { email: "faculty.karthik@assessflow.edu" },
    update: {},
    create: {
      email: "faculty.karthik@assessflow.edu",
      name: "Prof. Karthik Sundaram",
      passwordHash: hashPassword("Teacher@123"),
      role: "TEACHER",
      phone: "+91-98400-20002",
    },
  });

  const teacher1 = await prisma.teacherProfile.upsert({
    where: { userId: teacher1User.id },
    update: {},
    create: {
      userId: teacher1User.id,
      employeeId: "FAC-CS-101",
      designation: "Associate Professor",
      isAdvisor: true,
      departmentId: cseDept.id,
    },
  });

  const teacher2 = await prisma.teacherProfile.upsert({
    where: { userId: teacher2User.id },
    update: {},
    create: {
      userId: teacher2User.id,
      employeeId: "FAC-CS-102",
      designation: "Assistant Professor",
      isAdvisor: false,
      departmentId: cseDept.id,
    },
  });

  // 6. Subjects (AR2025 codes)
  const subDSA = await prisma.subject.upsert({
    where: { code: "CS25301" },
    update: {},
    create: {
      code: "CS25301",
      name: "Data Structures & Algorithms",
      semester: 3,
      credits: 4,
      ltp: "3-0-2",
      category: "ES_PC",
      deliveryType: "LAB_INTEGRATED",
      internalMaxMarks: 40,
      weightConfig: { assignment: 8, quiz: 8, caseStudy: 8, lab: 8, attendance: 8 },
      departmentId: cseDept.id,
      courseId: cseCourse.id,
    },
  });

  const subDBMS = await prisma.subject.upsert({
    where: { code: "CS25302" },
    update: {},
    create: {
      code: "CS25302",
      name: "Database Management Systems",
      semester: 3,
      credits: 3,
      ltp: "3-0-0",
      category: "ES_PC",
      deliveryType: "THEORY",
      internalMaxMarks: 40,
      weightConfig: { assignment: 8, quiz: 8, caseStudy: 8, lab: 8, attendance: 8 },
      departmentId: cseDept.id,
      courseId: cseCourse.id,
    },
  });

  const subWebSD = await prisma.subject.upsert({
    where: { code: "CS25S01" },
    update: {},
    create: {
      code: "CS25S01",
      name: "Full-Stack Cloud Engineering",
      semester: 3,
      credits: 2,
      ltp: "1-0-2",
      category: "SD",
      deliveryType: "CONTINUOUS_ONLY",
      internalMaxMarks: 40,
      weightConfig: { assignment: 8, quiz: 8, caseStudy: 8, lab: 8, attendance: 8 },
      departmentId: cseDept.id,
      courseId: cseCourse.id,
    },
  });

  await prisma.subject.upsert({
    where: { code: "EC25301" },
    update: {},
    create: {
      code: "EC25301",
      name: "Signals and Systems",
      semester: 3,
      credits: 3,
      ltp: "3-0-0",
      category: "ES_PC",
      deliveryType: "THEORY",
      internalMaxMarks: 40,
      weightConfig: { assignment: 8, quiz: 8, caseStudy: 8, lab: 8, attendance: 8 },
      departmentId: eceDept.id,
      courseId: eceCourse.id,
    },
  });

  // 7. Teacher Assignments
  await prisma.teacherAssignment.upsert({
    where: {
      teacherId_subjectId_section_academicYear: {
        teacherId: teacher1.id,
        subjectId: subDSA.id,
        section: "A",
        academicYear: "2025-2026",
      },
    },
    update: {},
    create: { teacherId: teacher1.id, subjectId: subDSA.id, section: "A" },
  });

  await prisma.teacherAssignment.upsert({
    where: {
      teacherId_subjectId_section_academicYear: {
        teacherId: teacher1.id,
        subjectId: subDBMS.id,
        section: "A",
        academicYear: "2025-2026",
      },
    },
    update: {},
    create: { teacherId: teacher1.id, subjectId: subDBMS.id, section: "A" },
  });

  await prisma.teacherAssignment.upsert({
    where: {
      teacherId_subjectId_section_academicYear: {
        teacherId: teacher2.id,
        subjectId: subWebSD.id,
        section: "A",
        academicYear: "2025-2026",
      },
    },
    update: {},
    create: { teacherId: teacher2.id, subjectId: subWebSD.id, section: "A" },
  });

  // 8. Students
  const studentSeeds = [
    { email: "aarav.25cs001@assessflow.edu", name: "Aarav Menon", reg: "211425104001", profile: "HIGH" },
    { email: "diya.25cs002@assessflow.edu", name: "Diya Raghavan", reg: "211425104002", profile: "RISK_ATTENDANCE" },
    { email: "rohan.25cs003@assessflow.edu", name: "Rohan Iyer", reg: "211425104003", profile: "RISK_HIGH" },
    { email: "meera.25cs004@assessflow.edu", name: "Meera Balasubramanian", reg: "211425104004", profile: "STEADY" },
    { email: "vikram.25cs005@assessflow.edu", name: "Vikramaditya S", reg: "211425104005", profile: "HIGH" },
  ];

  const students: { id: string; userId: string; name: string; profile: string }[] = [];

  for (const s of studentSeeds) {
    const u = await prisma.user.upsert({
      where: { email: s.email },
      update: {},
      create: {
        email: s.email,
        name: s.name,
        passwordHash: hashPassword("Student@123"),
        role: "STUDENT",
      },
    });
    const sp = await prisma.studentProfile.upsert({
      where: { userId: u.id },
      update: {},
      create: {
        userId: u.id,
        registerNumber: s.reg,
        semester: 3,
        section: "A",
        batchYear: 2025,
        departmentId: cseDept.id,
      },
    });
    students.push({ id: sp.id, userId: u.id, name: s.name, profile: s.profile });

    for (const subj of [subDSA, subDBMS, subWebSD]) {
      await prisma.enrollment.upsert({
        where: {
          studentId_subjectId_academicYear: {
            studentId: sp.id,
            subjectId: subj.id,
            academicYear: "2025-2026",
          },
        },
        update: {},
        create: { studentId: sp.id, subjectId: subj.id },
      });
    }
  }

  // 9. Attendance (10 sessions across recent days — single batch insert)
  const existingAtt = await prisma.attendance.count();
  if (existingAtt === 0) {
    const today = new Date();
    const attendanceRows: Array<{
      studentId: string;
      subjectId: string;
      date: Date;
      period: number;
      status: "PRESENT" | "ABSENT" | "LATE" | "ON_DUTY";
      markedById: string;
    }> = [];

    for (let dayOffset = 9; dayOffset >= 0; dayOffset--) {
      const d = new Date(today);
      d.setHours(9, 0, 0, 0);
      d.setDate(d.getDate() - dayOffset);

      for (const subj of [subDSA, subDBMS, subWebSD]) {
        for (const st of students) {
          let status: "PRESENT" | "ABSENT" | "LATE" | "ON_DUTY" = "PRESENT";
          if (st.profile === "RISK_ATTENDANCE" && dayOffset % 4 === 0) status = "ABSENT";
          if (st.profile === "RISK_HIGH" && dayOffset % 3 === 0) status = "ABSENT";
          if (st.profile === "STEADY" && dayOffset === 2) status = "ABSENT";
          if (st.profile === "HIGH" && dayOffset === 1 && subj.id === subDSA.id) status = "ON_DUTY";

          attendanceRows.push({
            studentId: st.id,
            subjectId: subj.id,
            date: d,
            period: 1,
            status,
            markedById: teacher1User.id,
          });
        }
      }
    }

    await prisma.attendance.createMany({
      data: attendanceRows,
      skipDuplicates: true,
    });
  }

  // 10. Assignments & Submissions
  const existingAssignments = await prisma.assignment.count();
  if (existingAssignments === 0) {
    const pastDue = new Date(Date.now() - 4 * 86400_000);
    const futureDue = new Date(Date.now() + 5 * 86400_000);

    const a1 = await prisma.assignment.create({
      data: {
        subjectId: subDSA.id,
        title: "AVL Trees & Self-Balancing Complexity Analysis",
        description: "Implement insertion and rotation operations for AVL trees and compare lookup latency against unbalanced BSTs.",
        maxMarks: 20,
        dueDate: pastDue,
        createdById: teacher1User.id,
      },
    });

    const a2 = await prisma.assignment.create({
      data: {
        subjectId: subDSA.id,
        title: "Dijkstra & Bellman-Ford Shortest Path Benchmark",
        description: "Submit asymptotic proof and benchmark graphs for sparse vs. dense road networks.",
        maxMarks: 20,
        dueDate: futureDue,
        createdById: teacher1User.id,
      },
    });

    const a3 = await prisma.assignment.create({
      data: {
        subjectId: subDBMS.id,
        title: "BCNF Normalization & Transaction Isolation",
        description: "Normalize the provided hospital ERP schema up to BCNF and demonstrate phantom-read prevention.",
        maxMarks: 20,
        dueDate: pastDue,
        createdById: teacher1User.id,
      },
    });

    // Grade past assignments for most students; leave Rohan missing to demonstrate risk rules
    for (const st of students) {
      if (st.profile !== "RISK_HIGH") {
        const score1 = st.profile === "HIGH" ? 19 : st.profile === "STEADY" ? 16 : 13;
        await prisma.assignmentSubmission.create({
          data: {
            assignmentId: a1.id,
            studentId: st.id,
            submissionText: "Implemented AVL rotations (LL, RR, LR, RL) with O(log n) rebalancing verified across 50,000 keys.",
            fileName: `${st.name.split(" ")[0].toLowerCase()}_avl_report.pdf`,
            marks: score1,
            feedback: score1 >= 18 ? "Excellent empirical analysis and clean invariant proofs." : "Good work; add edge-case memory diagrams.",
            status: "GRADED",
            gradedAt: new Date(),
          },
        });
        await prisma.assignmentSubmission.create({
          data: {
            assignmentId: a3.id,
            studentId: st.id,
            submissionText: "Decomposed all functional dependencies cleanly into lossless BCNF relations.",
            fileName: `${st.name.split(" ")[0].toLowerCase()}_bcnf.pdf`,
            marks: score1 - 1,
            feedback: "Clear dependency closure derivations.",
            status: "GRADED",
            gradedAt: new Date(),
          },
        });
      }
      if (st.profile === "HIGH") {
        await prisma.assignmentSubmission.create({
          data: {
            assignmentId: a2.id,
            studentId: st.id,
            submissionText: "Submitted benchmark script and adjacency list implementation ahead of deadline.",
            fileName: `${st.name.split(" ")[0].toLowerCase()}_graphs.pdf`,
            status: "SUBMITTED",
          },
        });
      }
    }
  }

  // 11. Quizzes (1 closed with revealed answers, 1 active/open with hidden answer key!)
  const existingQuizzes = await prisma.quiz.count();
  if (existingQuizzes === 0) {
    const closedStart = new Date(Date.now() - 7 * 86400_000);
    const closedEnd = new Date(Date.now() - 2 * 86400_000);
    const openStart = new Date(Date.now() - 3600_000);
    const openEnd = new Date(Date.now() + 7 * 86400_000);

    const closedQuiz = await prisma.quiz.create({
      data: {
        subjectId: subDSA.id,
        title: "Unit I: Asymptotic Bounds & Linear Structures",
        description: "Covers recurrence relations, stacks, queues, and amortized analysis.",
        durationMinutes: 15,
        maxMarks: 10,
        opensAt: closedStart,
        closesAt: closedEnd,
        createdById: teacher1User.id,
        questions: {
          create: [
            {
              orderIndex: 0,
              prompt: "What is the tight worst-case time complexity of searching in a balanced AVL tree with n nodes?",
              options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
              correctOptionIndex: 1,
              explanation: "AVL height is bounded by 1.44 log2(n), guaranteeing O(log n) lookup.",
              marks: 5,
            },
            {
              orderIndex: 1,
              prompt: "Which data structure is best suited for Breadth-First Search (BFS) traversal?",
              options: ["Stack", "Queue", "Priority Heap", "Disjoint Set"],
              correctOptionIndex: 1,
              explanation: "BFS explores vertices level-by-level using FIFO ordering via a Queue.",
              marks: 5,
            },
          ],
        },
      },
      include: { questions: true },
    });

    for (const st of students) {
      const q1Ans = st.profile === "RISK_HIGH" ? 2 : 1;
      const q2Ans = st.profile === "HIGH" || st.profile === "STEADY" ? 1 : 0;
      const score = (q1Ans === 1 ? 5 : 0) + (q2Ans === 1 ? 5 : 0);
      await prisma.quizAttempt.create({
        data: {
          quizId: closedQuiz.id,
          studentId: st.id,
          answers: {
            [closedQuiz.questions[0].id]: q1Ans,
            [closedQuiz.questions[1].id]: q2Ans,
          },
          score,
          maxScore: 10,
          submittedAt: closedEnd,
        },
      });
    }

    await prisma.quiz.create({
      data: {
        subjectId: subDSA.id,
        title: "Unit II: Trees, Heaps & Hashing (Live Quiz)",
        description: "Active assessment — correct answers remain locked until quiz closure.",
        durationMinutes: 20,
        maxMarks: 10,
        opensAt: openStart,
        closesAt: openEnd,
        createdById: teacher1User.id,
        questions: {
          create: [
            {
              orderIndex: 0,
              prompt: "Building a binary min-heap from an unsorted array of n elements using Floyd's bottom-up algorithm takes:",
              options: ["O(n log n)", "O(n)", "O(log n)", "O(n^2)"],
              correctOptionIndex: 1,
              explanation: "Sum of node heights converges to O(n) linear time.",
              marks: 5,
            },
            {
              orderIndex: 1,
              prompt: "In open addressing hash tables, which probing technique completely eliminates primary clustering?",
              options: ["Linear probing", "Double hashing", "Sequential chaining", "Static offset"],
              correctOptionIndex: 1,
              explanation: "Double hashing uses a secondary hash function for step size, preventing primary clustering.",
              marks: 5,
            },
          ],
        },
      },
    });
  }

  // 12. Case Studies + Rubrics + Submissions
  const existingCS = await prisma.caseStudy.count();
  if (existingCS === 0) {
    const cs = await prisma.caseStudy.create({
      data: {
        subjectId: subDSA.id,
        title: "High-Throughput Ride-Matching Spatial Index",
        scenario: "Design a spatial indexing & caching pipeline capable of matching 50,000 concurrent drivers and riders within 80ms p95 latency.",
        maxMarks: 20,
        dueDate: new Date(Date.now() - 2 * 86400_000),
        createdById: teacher1User.id,
        rubrics: {
          create: [
            { orderIndex: 0, criterion: "Data Structure Selection", description: "Justification of QuadTree / Geohash / R-Tree", maxPoints: 8 },
            { orderIndex: 1, criterion: "Latency & Concurrency", description: "Lock-free updates and memory budget analysis", maxPoints: 7 },
            { orderIndex: 2, criterion: "Trade-off Documentation", description: "Clear failure-mode & edge-case discussion", maxPoints: 5 },
          ],
        },
      },
      include: { rubrics: true },
    });

    for (const st of students) {
      if (st.profile === "RISK_HIGH") continue;
      const mult = st.profile === "HIGH" ? 0.95 : st.profile === "STEADY" ? 0.8 : 0.65;
      const rubricScores: Record<string, number> = {};
      let total = 0;
      for (const r of cs.rubrics) {
        const pts = Math.round(r.maxPoints * mult * 10) / 10;
        rubricScores[r.id] = pts;
        total += pts;
      }
      await prisma.caseStudySubmission.create({
        data: {
          caseStudyId: cs.id,
          studentId: st.id,
          analysisText: "Proposed a Geohash prefix trie backed by an in-memory LRU tile cache and bounded k-NN sweep.",
          rubricScores,
          totalScore: Math.round(total * 10) / 10,
          feedback: "Well-reasoned spatial partition trade-offs.",
          status: "GRADED",
          gradedAt: new Date(),
        },
      });
    }
  }

  // 13. Digital Laboratory Records
  const existingLabs = await prisma.labRecord.count();
  if (existingLabs === 0) {
    for (const st of students) {
      if (st.profile === "RISK_HIGH") continue;
      const marks = st.profile === "HIGH" ? 9.5 : st.profile === "STEADY" ? 8.5 : 7.0;
      await prisma.labRecord.create({
        data: {
          subjectId: subDSA.id,
          studentId: st.id,
          experimentNo: 1,
          experimentDate: new Date(Date.now() - 5 * 86400_000),
          topic: "Infix to Postfix Expression Conversion using Stack",
          aim: "To design and verify an operator-precedence stack converter for arithmetic expressions.",
          algorithm: "1. Scan tokens left-to-right.\n2. Output operands directly.\n3. Push '(' and pop until ')' on closing.\n4. Pop higher/equal precedence operators before pushing.",
          code: "function toPostfix(expr) {\n  const prec = { '+':1, '-':1, '*':2, '/':2, '^':3 };\n  // stack-based shunting yard\n  return result;\n}",
          output: "Input: A+(B*C-(D/E^F)*G)*H  =>  Output: ABC*DEF^/G*-H*+",
          result: "Verified infix-to-postfix conversion for nested parentheses and right-associative exponentiation.",
          marks,
          maxMarks: 10,
          feedback: "Clean implementation and complete edge-case trace.",
          status: "GRADED",
          reviewedAt: new Date(),
        },
      });
    }
  }

  // 14. Sync Internal Assessments, Analytics, Risk Indicators & Certificates
  for (const st of students) {
    for (const subj of [subDSA, subDBMS, subWebSD]) {
      await syncStudentSubjectInternal(st.id, subj.id);
      await syncStudentSubjectRisk(st.id, subj.id);
      await generateStudentSubjectAnalytics(st.id, subj.id);
    }
    if (st.profile === "HIGH") {
      await issueCertificateIfEligible(st.id, subDSA.id);
    }
  }

  // 15. Announcements & Notifications
  const existingAnn = await prisma.announcement.count();
  if (existingAnn === 0) {
    await prisma.announcement.createMany({
      data: [
        {
          title: "AR2025-UG(Affl.) Continuous Assessment Schedule — Odd Semester",
          content: "Internal Examination I commences next month. Ensure minimum 80% attendance across all registered courses as per AR2025 Clause 11.2.",
          scope: "INSTITUTION",
          isPinned: true,
          authorId: adminUser.id,
        },
        {
          title: "CSE Department Technical Review & Lab Record Verification",
          content: "All III-semester CSE students must submit Digital Lab Records Exp 1–3 before Friday 5:00 PM for internal mark verification.",
          scope: "DEPARTMENT",
          isPinned: true,
          departmentId: cseDept.id,
          authorId: hodCseUser.id,
        },
        {
          title: "CS25301 Unit II Live Quiz Open",
          content: "The Unit II timed online quiz on Trees, Heaps & Hashing is open for 7 days. Answer keys unlock automatically after closure.",
          scope: "SUBJECT",
          subjectId: subDSA.id,
          authorId: teacher1User.id,
        },
      ],
    });
  }

  const existingNotif = await prisma.notification.count();
  if (existingNotif === 0) {
    for (const st of students) {
      await prisma.notification.create({
        data: {
          userId: st.userId,
          title: "New Quiz Available: CS25301 Unit II",
          message: "Complete the 20-minute Trees, Heaps & Hashing quiz before the closing deadline.",
          type: "QUIZ",
          link: "/student?tab=quizzes",
        },
      });
      if (st.profile === "RISK_ATTENDANCE" || st.profile === "RISK_HIGH") {
        await prisma.notification.create({
          data: {
            userId: st.userId,
            title: "Attendance Advisory (AR2025 80% Rule)",
            message: "Your current attendance is below 80% in CS25301. Please meet your Faculty Advisor.",
            type: "RISK_ALERT",
            link: "/student?tab=attendance",
          },
        });
      }
    }
  }

  console.log("AssessFlowAI seed completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
