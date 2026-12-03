import { PrismaClient, Difficulty, SectionType, TagCategory } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const VOCAB_TOPICS = [
  { name: 'Business', description: 'Core corporate strategy, contracts, and operations vocabulary.' },
  { name: 'Office', description: 'Everyday workplace equipment, memos, and administrative terms.' },
  { name: 'Meetings', description: 'Agendas, minutes, consensus, and presentation vocabulary.' },
  { name: 'Travel', description: 'Flights, itineraries, hotel reservations, and business trips.' },
  { name: 'Transportation', description: 'Commuting, shipping, freight, and transit schedules.' },
  { name: 'Restaurants', description: 'Dining, catering, reservations, and hospitality.' },
  { name: 'Marketing', description: 'Campaigns, branding, target audiences, and promotions.' },
  { name: 'Finance', description: 'Budgets, invoices, quarterly earnings, and accounting.' },
  { name: 'Human Resources', description: 'Recruitment, onboarding, benefits, and performance reviews.' },
  { name: 'Manufacturing', description: 'Production lines, quality control, inventory, and safety.' },
  { name: 'Technology', description: 'Software updates, cybersecurity, IT support, and devices.' },
  { name: 'Customer Service', description: 'Warranties, refunds, inquiries, and client satisfaction.' },
];

const SAMPLE_VOCABULARY = [
  {
    word: 'agenda',
    ipa: '/əˈdʒendə/',
    viMeaning: 'chương trình nghị sự',
    enDefinition: 'A list of items to be discussed at a formal meeting.',
    exampleEn: 'Please review the agenda before tomorrow morning’s board meeting.',
    exampleVi: 'Vui lòng xem lại chương trình nghị sự trước cuộc họp hội đồng quản trị sáng mai.',
    wordType: 'noun',
    synonyms: ['schedule', 'program', 'docket'],
    antonyms: [],
    topic: 'Meetings',
    difficulty: Difficulty.EASY,
  },
  {
    word: 'reimburse',
    ipa: '/ˌriːɪmˈbɜːrs/',
    viMeaning: 'hoàn trả, bồi hoàn chi phí',
    enDefinition: 'To repay a person who has spent or lost money.',
    exampleEn: 'The company will reimburse employees for all approved travel expenses.',
    exampleVi: 'Công ty sẽ hoàn trả cho nhân viên mọi chi phí đi lại đã được phê duyệt.',
    wordType: 'verb',
    synonyms: ['refund', 'compensate', 'repay'],
    antonyms: ['charge', 'withhold'],
    topic: 'Finance',
    difficulty: Difficulty.MEDIUM,
  },
  {
    word: 'itinerary',
    ipa: '/aɪˈtɪnəreri/',
    viMeaning: 'lịch trình chuyến đi',
    enDefinition: 'A planned route or journey, including times and places.',
    exampleEn: 'Ms. Tanaka emailed the updated flight itinerary to the regional director.',
    exampleVi: 'Cô Tanaka đã gửi email lịch trình chuyến bay cập nhật cho giám đốc khu vực.',
    wordType: 'noun',
    synonyms: ['schedule', 'route', 'plan'],
    antonyms: [],
    topic: 'Travel',
    difficulty: Difficulty.MEDIUM,
  },
  {
    word: 'compliance',
    ipa: '/kəmˈplaɪəns/',
    viMeaning: 'sự tuân thủ (quy định)',
    enDefinition: 'The action or fact of complying with a wish, command, or regulation.',
    exampleEn: 'All factory equipment must be inspected for safety compliance.',
    exampleVi: 'Tất cả thiết bị nhà máy phải được kiểm tra để đảm bảo tuân thủ an toàn.',
    wordType: 'noun',
    synonyms: ['adherence', 'conformity', 'obedience'],
    antonyms: ['violation', 'noncompliance'],
    topic: 'Manufacturing',
    difficulty: Difficulty.HARD,
  },
  {
    word: 'merchandise',
    ipa: '/ˈmɜːrtʃəndaɪs/',
    viMeaning: 'hàng hóa',
    enDefinition: 'Goods to be bought and sold.',
    exampleEn: 'Damaged merchandise may be returned within 30 days with a receipt.',
    exampleVi: 'Hàng hóa bị hư hỏng có thể được trả lại trong vòng 30 ngày kèm hóa đơn.',
    wordType: 'noun',
    synonyms: ['goods', 'products', 'stock'],
    antonyms: [],
    topic: 'Customer Service',
    difficulty: Difficulty.MEDIUM,
  },
  {
    word: 'campaign',
    ipa: '/kæmˈpeɪn/',
    viMeaning: 'chiến dịch (quảng cáo/tiếp thị)',
    enDefinition: 'An organized course of action to achieve a marketing or business goal.',
    exampleEn: 'Our summer advertising campaign increased online sales by 22 percent.',
    exampleVi: 'Chiến dịch quảng cáo mùa hè của chúng tôi đã tăng doanh số trực tuyến lên 22%.',
    wordType: 'noun',
    synonyms: ['promotion', 'drive', 'initiative'],
    antonyms: [],
    topic: 'Marketing',
    difficulty: Difficulty.EASY,
  },
  {
    word: 'applicant',
    ipa: '/ˈæplɪkənt/',
    viMeaning: 'ứng viên',
    enDefinition: 'A person who makes a formal application for a job or position.',
    exampleEn: 'Each applicant must submit two letters of recommendation.',
    exampleVi: 'Mỗi ứng viên phải nộp hai thư giới thiệu.',
    wordType: 'noun',
    synonyms: ['candidate', 'contender'],
    antonyms: ['employer', 'interviewer'],
    topic: 'Human Resources',
    difficulty: Difficulty.EASY,
  },
  {
    word: 'shipment',
    ipa: '/ˈʃɪpmənt/',
    viMeaning: 'lô hàng, sự vận chuyển',
    enDefinition: 'The action of shipping goods, or the goods shipped together.',
    exampleEn: 'The express shipment arrived at the warehouse ahead of schedule.',
    exampleVi: 'Lô hàng chuyển phát nhanh đã đến kho trước thời hạn.',
    wordType: 'noun',
    synonyms: ['delivery', 'freight', 'cargo'],
    antonyms: [],
    topic: 'Transportation',
    difficulty: Difficulty.EASY,
  },
  {
    word: 'beverage',
    ipa: '/ˈbevərɪdʒ/',
    viMeaning: 'đồ uống',
    enDefinition: 'A drink other than water.',
    exampleEn: 'Complimentary beverages will be served in the lobby during the break.',
    exampleVi: 'Đồ uống miễn phí sẽ được phục vụ tại sảnh trong giờ giải lao.',
    wordType: 'noun',
    synonyms: ['drink', 'refreshment'],
    antonyms: [],
    topic: 'Restaurants',
    difficulty: Difficulty.EASY,
  },
  {
    word: 'stationary',
    ipa: '/ˈsteɪʃəneri/',
    viMeaning: 'đứng yên, cố định',
    enDefinition: 'Not moving or not intended to be moved.',
    exampleEn: 'Please remain stationary while the scanner calibrates.',
    exampleVi: 'Vui lòng giữ nguyên vị trí trong khi máy quét hiệu chỉnh.',
    wordType: 'adjective',
    synonyms: ['fixed', 'immobile', 'static'],
    antonyms: ['mobile', 'moving'],
    topic: 'Office',
    difficulty: Difficulty.HARD,
  },
  {
    word: 'deploy',
    ipa: '/dɪˈplɔɪ/',
    viMeaning: 'triển khai (hệ thống/phần mềm)',
    enDefinition: 'To bring software or resources into effective action.',
    exampleEn: 'The IT department will deploy the security patch at midnight.',
    exampleVi: 'Bộ phận CNTT sẽ triển khai bản vá bảo mật vào nửa đêm.',
    wordType: 'verb',
    synonyms: ['implement', 'launch', 'roll out'],
    antonyms: ['withdraw', 'decommission'],
    topic: 'Technology',
    difficulty: Difficulty.MEDIUM,
  },
  {
    word: 'quarterly',
    ipa: '/ˈkwɔːrtərli/',
    viMeaning: 'hàng quý',
    enDefinition: 'Done, produced, or occurring once every quarter of a year.',
    exampleEn: 'The CFO presented the quarterly revenue report to investors.',
    exampleVi: 'Giám đốc tài chính đã trình bày báo cáo doanh thu hàng quý cho các nhà đầu tư.',
    wordType: 'adjective',
    synonyms: ['seasonal', 'three-monthly'],
    antonyms: ['annual', 'daily'],
    topic: 'Business',
    difficulty: Difficulty.EASY,
  },
  {
    word: 'collaborate',
    ipa: '/kəˈlæbəreɪt/',
    viMeaning: 'hợp tác, cộng tác',
    enDefinition: 'Work jointly on an activity or project.',
    exampleEn: 'Designers and engineers collaborate closely on every product release.',
    exampleVi: 'Các nhà thiết kế và kỹ sư hợp tác chặt chẽ trong mỗi lần ra mắt sản phẩm.',
    wordType: 'verb',
    synonyms: ['cooperate', 'partner', 'team up'],
    antonyms: ['compete', 'oppose'],
    topic: 'Business',
    difficulty: Difficulty.MEDIUM,
  },
  {
    word: 'warranty',
    ipa: '/ˈwɔːrənti/',
    viMeaning: 'phiếu bảo hành, sự bảo đảm',
    enDefinition: 'A written guarantee issued to the purchaser of an article.',
    exampleEn: 'This printer comes with a two-year manufacturer warranty.',
    exampleVi: 'Máy in này đi kèm bảo hành hai năm của nhà sản xuất.',
    wordType: 'noun',
    synonyms: ['guarantee', 'assurance'],
    antonyms: [],
    topic: 'Customer Service',
    difficulty: Difficulty.MEDIUM,
  },
  {
    word: 'allocate',
    ipa: '/ˈæləkeɪt/',
    viMeaning: 'phân bổ',
    enDefinition: 'Distribute resources or duties for a particular purpose.',
    exampleEn: 'We need to allocate additional funds to research and development.',
    exampleVi: 'Chúng ta cần phân bổ thêm ngân sách cho nghiên cứu và phát triển.',
    wordType: 'verb',
    synonyms: ['assign', 'allot', 'distribute'],
    antonyms: ['withhold', 'hoard'],
    topic: 'Finance',
    difficulty: Difficulty.HARD,
  },
  {
    word: 'unanimous',
    ipa: '/juːˈnænɪməs/',
    viMeaning: 'nhất trí hoàn toàn',
    enDefinition: 'Fully in agreement.',
    exampleEn: 'The committee reached a unanimous decision to expand operations.',
    exampleVi: 'Ủy ban đã đạt được quyết định nhất trí mở rộng hoạt động.',
    wordType: 'adjective',
    synonyms: ['united', 'agreed'],
    antonyms: ['divided', 'split'],
    topic: 'Meetings',
    difficulty: Difficulty.HARD,
  },
];

const ERROR_TAGS = [
  { name: 'Grammar', category: TagCategory.GRAMMAR },
  { name: 'Vocabulary', category: TagCategory.VOCABULARY },
  { name: 'Tenses', category: TagCategory.GRAMMAR },
  { name: 'Prepositions', category: TagCategory.GRAMMAR },
  { name: 'Word forms', category: TagCategory.GRAMMAR },
  { name: 'Sentence structure', category: TagCategory.GRAMMAR },
  { name: 'Listening comprehension', category: TagCategory.ERROR_TYPE },
  { name: 'Main idea', category: TagCategory.ERROR_TYPE },
  { name: 'Specific information', category: TagCategory.ERROR_TYPE },
  { name: 'Inference', category: TagCategory.ERROR_TYPE },
  { name: 'Reference questions', category: TagCategory.ERROR_TYPE },
  { name: 'Reading speed', category: TagCategory.ERROR_TYPE },
];

async function main() {
  console.log('Seeding TOEIC Learning & Examination Platform...');

  // 1. Create Demo User
  const demoPasswordHash = await bcrypt.hash('Demo1234!', 10);
  await prisma.user.upsert({
    where: { email: 'demo@toeicmaster.dev' },
    update: {},
    create: {
      email: 'demo@toeicmaster.dev',
      name: 'Minh Nguyen',
      passwordHash: demoPasswordHash,
      targetScore: 800,
      dailyGoal: 25,
    },
  });

  // 2. Tags
  const tagMap = new Map<string, string>();
  for (const t of ERROR_TAGS) {
    const tag = await prisma.tag.upsert({
      where: { name: t.name },
      update: { category: t.category },
      create: { name: t.name, category: t.category },
    });
    tagMap.set(t.name, tag.id);
  }

  // 3. Vocabulary Collections & Words
  const collectionMap = new Map<string, string>();
  for (const col of VOCAB_TOPICS) {
    const existing = await prisma.vocabularyCollection.findFirst({
      where: { name: col.name, isSystem: true },
    });
    if (existing) {
      collectionMap.set(col.name, existing.id);
    } else {
      const created = await prisma.vocabularyCollection.create({
        data: {
          name: col.name,
          description: col.description,
          topic: col.name,
          isSystem: true,
        },
      });
      collectionMap.set(col.name, created.id);
    }
  }

  for (const v of SAMPLE_VOCABULARY) {
    const vocab = await prisma.vocabulary.upsert({
      where: { word: v.word },
      update: v,
      create: v,
    });
    const colId = collectionMap.get(v.topic);
    if (colId) {
      await prisma.collectionWord.upsert({
        where: {
          collectionId_vocabularyId: {
            collectionId: colId,
            vocabularyId: vocab.id,
          },
        },
        update: {},
        create: {
          collectionId: colId,
          vocabularyId: vocab.id,
        },
      });
    }
  }

  // 4. Media Assets (SVG illustrations for Part 1)
  const existingTest = await prisma.test.findFirst({
    where: { title: 'TOEIC Practice Mock Test 1 (200 Questions)' },
  });
  if (existingTest) {
    console.log('Seed data already exists. Skipping duplicate test creation.');
    return;
  }

  const part1Images = await Promise.all([
    prisma.mediaAsset.create({
      data: {
        type: 'IMAGE',
        url: '/media/images/part1_meeting.svg',
        mimeType: 'image/svg+xml',
        altText: 'Two colleagues reviewing documents at a conference table with a laptop.',
      },
    }),
    prisma.mediaAsset.create({
      data: {
        type: 'IMAGE',
        url: '/media/images/part1_warehouse.svg',
        mimeType: 'image/svg+xml',
        altText: 'A worker stacking boxes onto a wooden pallet in a warehouse.',
      },
    }),
    prisma.mediaAsset.create({
      data: {
        type: 'IMAGE',
        url: '/media/images/part1_cafe.svg',
        mimeType: 'image/svg+xml',
        altText: 'Outdoor cafe tables and chairs arranged along a cobblestone walkway.',
      },
    }),
  ]);

  // 5. Create Full-Length 200-Question Mock Test
  const fullTest = await prisma.test.create({
    data: {
      title: 'TOEIC Practice Mock Test 1 (200 Questions)',
      description:
        'Original TOEIC-style full-length 200-question Listening & Reading simulation following the standard 7-part structure (120 minutes).',
      isFullLength: true,
      totalQuestions: 200,
      listeningDurationM: 45,
      readingDurationM: 75,
      source: 'Original TOEIC-Style Practice Set',
      license: 'CC-BY-4.0',
    },
  });

  const sectionsSpec = [
    { part: 1, type: SectionType.LISTENING, title: 'Part 1: Photographs', count: 6 },
    { part: 2, type: SectionType.LISTENING, title: 'Part 2: Question-Response', count: 25 },
    { part: 3, type: SectionType.LISTENING, title: 'Part 3: Conversations', count: 39 },
    { part: 4, type: SectionType.LISTENING, title: 'Part 4: Talks', count: 30 },
    { part: 5, type: SectionType.READING, title: 'Part 5: Incomplete Sentences', count: 30 },
    { part: 6, type: SectionType.READING, title: 'Part 6: Text Completion', count: 16 },
    { part: 7, type: SectionType.READING, title: 'Part 7: Reading Comprehension', count: 54 },
  ];

  const sectionRecords = new Map<number, string>();
  for (let i = 0; i < sectionsSpec.length; i++) {
    const spec = sectionsSpec[i];
    const sec = await prisma.testSection.create({
      data: {
        testId: fullTest.id,
        sectionType: spec.type,
        part: spec.part,
        title: spec.title,
        orderIndex: i + 1,
      },
    });
    sectionRecords.set(spec.part, sec.id);
  }

  let qNum = 1;

  // --- PART 1 (6 Questions) ---
  const part1Templates = [
    {
      topic: 'Meetings',
      img: part1Images[0].id,
      transcript:
        '(A) They are shaking hands across the desk. (B) They are reviewing documents together at a table. (C) One woman is closing the window blinds. (D) The conference room is completely empty.',
      correct: 'B',
      summary: 'The image shows two colleagues looking over printed documents next to a laptop.',
    },
    {
      topic: 'Manufacturing',
      img: part1Images[1].id,
      transcript:
        '(A) A worker is stacking boxes onto a pallet. (B) A truck is being unloaded at the dock. (C) Boxes are scattered across the office floor. (D) Two employees are painting a wall.',
      correct: 'A',
      summary: 'A warehouse worker is placing cardboard boxes onto a wooden pallet.',
    },
    {
      topic: 'Restaurants',
      img: part1Images[2].id,
      transcript:
        '(A) Customers are waiting in a long line. (B) A waiter is clearing dishes from a counter. (C) Outdoor tables and chairs are arranged along a walkway. (D) Umbrellas are being folded up for storage.',
      correct: 'C',
      summary: 'Empty outdoor cafe tables and chairs are neatly arranged along the sidewalk.',
    },
  ];

  for (let i = 0; i < 6; i++) {
    const tpl = part1Templates[i % part1Templates.length];
    await prisma.question.create({
      data: {
        testSectionId: sectionRecords.get(1),
        part: 1,
        questionNumber: qNum++,
        questionType: 'Photograph Description',
        difficulty: i % 2 === 0 ? Difficulty.EASY : Difficulty.MEDIUM,
        topic: tpl.topic,
        prompt: 'Listen to the four statements and choose the one that best describes the photograph.',
        transcript: tpl.transcript,
        imageAssetId: tpl.img,
        correctOption: tpl.correct,
        options: {
          create: [
            { label: 'A', content: 'Audio Option A' },
            { label: 'B', content: 'Audio Option B' },
            { label: 'C', content: 'Audio Option C' },
            { label: 'D', content: 'Audio Option D' },
          ],
        },
        explanation: {
          create: {
            summary: tpl.summary,
            distractorAnalysis: {
              A: 'Describes an action not depicted in the scene.',
              B: 'Matches the visual details in the photograph.',
              C: 'Mentions objects or actions absent from the scene.',
              D: 'Contradicts the visible setting.',
            },
            grammarNote: 'Present continuous (is/are + V-ing) describes ongoing actions in photographs.',
            viSummary: 'Nghe kỹ động từ chính ở thì hiện tại tiếp diễn và đối chiếu với hình ảnh.',
          },
        },
        questionTags: {
          create: [{ tagId: tagMap.get('Listening comprehension')! }],
        },
      },
    });
  }

  // --- PART 2 (25 Questions) ---
  const part2Bank = [
    {
      topic: 'Office',
      transcript:
        'Q: Where should I leave the signed vendor contracts?\n(A) On Ms. Sato’s desk by 4:00 P.M.\n(B) Yes, she signed it yesterday.\n(C) About twenty pages long.',
      correct: 'A',
      summary: '"Where" asks for a location; "On Ms. Sato’s desk" directly answers it.',
    },
    {
      topic: 'Travel',
      transcript:
        'Q: When does the shuttle to the airport depart?\n(A) Every thirty minutes from the main entrance.\n(B) I booked a window seat.\n(C) No, the flight was delayed.',
      correct: 'A',
      summary: '"When" asks for time/frequency; "Every thirty minutes" answers appropriately.',
    },
    {
      topic: 'Meetings',
      transcript:
        'Q: Who is leading the quarterly budget review?\n(A) In Conference Room B.\n(B) Mr. Alvarez from Finance.\n(C) It lasted two hours.',
      correct: 'B',
      summary: '"Who" requires a person; "Mr. Alvarez from Finance" is the only person.',
    },
    {
      topic: 'Customer Service',
      transcript:
        'Q: Could you send me a copy of the invoice?\n(A) Sure, I’ll email it right away.\n(B) The copier is on the second floor.\n(C) Next Tuesday afternoon.',
      correct: 'A',
      summary: 'Polite request "Could you..." is answered with agreement "Sure, I’ll email it right away."',
    },
    {
      topic: 'Technology',
      transcript:
        'Q: Why hasn’t the software update been installed yet?\n(A) We’re waiting for approval from IT.\n(B) On all office laptops.\n(C) Yes, it’s very user-friendly.',
      correct: 'A',
      summary: '"Why" asks for a reason; "waiting for approval" gives the reason.',
    },
  ];

  for (let i = 0; i < 25; i++) {
    const tpl = part2Bank[i % part2Bank.length];
    await prisma.question.create({
      data: {
        testSectionId: sectionRecords.get(2),
        part: 2,
        questionNumber: qNum++,
        questionType: 'Question-Response',
        difficulty: i % 3 === 0 ? Difficulty.EASY : i % 3 === 1 ? Difficulty.MEDIUM : Difficulty.HARD,
        topic: tpl.topic,
        prompt: 'Listen to the question and the three responses. Choose the best response.',
        transcript: tpl.transcript,
        correctOption: tpl.correct,
        options: {
          create: [
            { label: 'A', content: 'Audio Response A' },
            { label: 'B', content: 'Audio Response B' },
            { label: 'C', content: 'Audio Response C' },
          ],
        },
        explanation: {
          create: {
            summary: tpl.summary,
            distractorAnalysis: {
              A: 'Evaluated against question type (Wh-question / Yes-No / Request).',
              B: 'Often a sound-alike or topic-shift distractor.',
              C: 'Does not logically answer the prompt.',
            },
            viSummary: 'Chú ý từ để hỏi (Where/When/Who/Why) và tránh bẫy lặp từ.',
          },
        },
        questionTags: {
          create: [{ tagId: tagMap.get('Listening comprehension')! }],
        },
      },
    });
  }

  // --- PART 3 (39 Questions = 13 Conversations x 3 Questions) ---
  const part3Templates = [
    {
      topic: 'Marketing',
      title: 'Conversation: Product Launch Campaign',
      transcript:
        'Woman: Hi David, have the brochures for the new wireless speaker arrived from the print shop?\nMan: Not yet. The printer called to say there was a paper shortage, so they’ll deliver them tomorrow morning instead.\nWoman: That’s cutting it close—our trade show booth opens at noon. Let’s have someone pick them up directly at 9:00 A.M.',
      items: [
        {
          prompt: 'What are the speakers mainly discussing?',
          type: 'Main idea',
          options: [
            { label: 'A', content: 'Delayed printed promotional materials' },
            { label: 'B', content: 'Hiring a new graphic designer' },
            { label: 'C', content: 'Canceling a trade show appearance' },
            { label: 'D', content: 'Pricing a new wireless speaker' },
          ],
          correct: 'A',
          tag: 'Main idea',
        },
        {
          prompt: 'What caused the delay?',
          type: 'Specific information',
          options: [
            { label: 'A', content: 'A broken delivery truck' },
            { label: 'B', content: 'A shortage of paper' },
            { label: 'C', content: 'An incorrect address' },
            { label: 'D', content: 'A software outage' },
          ],
          correct: 'B',
          tag: 'Specific information',
        },
        {
          prompt: 'What does the woman suggest doing tomorrow morning?',
          type: 'Inference',
          options: [
            { label: 'A', content: 'Postponing the trade show' },
            { label: 'B', content: 'Switching to digital flyers' },
            { label: 'C', content: 'Collecting the brochures in person' },
            { label: 'D', content: 'Calling a different print shop' },
          ],
          correct: 'C',
          tag: 'Specific information',
        },
      ],
    },
  ];

  for (let g = 0; g < 13; g++) {
    const tpl = part3Templates[g % part3Templates.length];
    const group = await prisma.questionGroup.create({
      data: {
        testSectionId: sectionRecords.get(3),
        part: 3,
        title: `${tpl.title} (#${g + 1})`,
        passageType: 'conversation',
        transcript: tpl.transcript,
        orderIndex: g + 1,
      },
    });
    for (const item of tpl.items) {
      await prisma.question.create({
        data: {
          testSectionId: sectionRecords.get(3),
          questionGroupId: group.id,
          part: 3,
          questionNumber: qNum++,
          questionType: item.type,
          difficulty: Difficulty.MEDIUM,
          topic: tpl.topic,
          prompt: item.prompt,
          transcript: tpl.transcript,
          correctOption: item.correct,
          options: { create: item.options },
          explanation: {
            create: {
              summary: `Option (${item.correct}) is directly supported by the conversation.`,
              distractorAnalysis: {
                A: 'Check whether this matches the actual speaker statement.',
                B: 'Verify cause and effect mentioned in the dialogue.',
                C: 'Look at the final action proposed by the speaker.',
                D: 'Not mentioned in the conversation.',
              },
              viSummary: 'Đọc trước 3 câu hỏi và từ khóa trước khi đoạn hội thoại bắt đầu.',
            },
          },
          questionTags: {
            create: [
              { tagId: tagMap.get('Listening comprehension')! },
              { tagId: tagMap.get(item.tag)! },
            ],
          },
        },
      });
    }
  }

  // --- PART 4 (30 Questions = 10 Talks x 3 Questions) ---
  const part4Talk = {
    topic: 'Transportation',
    title: 'Announcement: Train Platform Change',
    transcript:
      'Attention passengers waiting for the 4:15 express train to Central Station. Due to routine track maintenance, today’s departure has been moved from Platform 3 to Platform 7. Please have your mobile tickets ready for scanning at the gate. Refreshments are available at the café near the east concourse.',
    items: [
      {
        prompt: 'Where is this announcement most likely being made?',
        type: 'Inference',
        options: [
          { label: 'A', content: 'At an airport terminal' },
          { label: 'B', content: 'At a railway station' },
          { label: 'C', content: 'Inside a shopping mall' },
          { label: 'D', content: 'On a ferry dock' },
        ],
        correct: 'B',
      },
      {
        prompt: 'Why was the departure platform changed?',
        type: 'Specific information',
        options: [
          { label: 'A', content: 'Severe weather' },
          { label: 'B', content: 'Track maintenance' },
          { label: 'C', content: 'A late-arriving crew' },
          { label: 'D', content: 'Overcrowding' },
        ],
        correct: 'B',
      },
      {
        prompt: 'What are passengers asked to prepare?',
        type: 'Specific information',
        options: [
          { label: 'A', content: 'Photo identification' },
          { label: 'B', content: 'Luggage tags' },
          { label: 'C', content: 'Mobile tickets' },
          { label: 'D', content: 'Printed receipts' },
        ],
        correct: 'C',
      },
    ],
  };

  for (let g = 0; g < 10; g++) {
    const group = await prisma.questionGroup.create({
      data: {
        testSectionId: sectionRecords.get(4),
        part: 4,
        title: `${part4Talk.title} (#${g + 1})`,
        passageType: 'talk',
        transcript: part4Talk.transcript,
        orderIndex: g + 1,
      },
    });
    for (const item of part4Talk.items) {
      await prisma.question.create({
        data: {
          testSectionId: sectionRecords.get(4),
          questionGroupId: group.id,
          part: 4,
          questionNumber: qNum++,
          questionType: item.type,
          difficulty: Difficulty.MEDIUM,
          topic: part4Talk.topic,
          prompt: item.prompt,
          transcript: part4Talk.transcript,
          correctOption: item.correct,
          options: { create: item.options },
          explanation: {
            create: {
              summary: `The announcement explicitly states the details supporting (${item.correct}).`,
              distractorAnalysis: {
                A: 'Incorrect setting or reason.',
                B: 'Check the exact reason stated after "Due to...".',
                C: 'Verify what passengers are instructed to have ready.',
                D: 'Not mentioned in the talk.',
              },
              viSummary: 'Chú ý các cụm từ chỉ nguyên nhân (Due to...) và chỉ dẫn hành động.',
            },
          },
          questionTags: {
            create: [
              { tagId: tagMap.get('Listening comprehension')! },
              { tagId: tagMap.get(item.type)! },
            ],
          },
        },
      });
    }
  }

  // --- PART 5 (30 Questions: Incomplete Sentences) ---
  const part5Bank = [
    {
      topic: 'Business',
      type: 'Word forms',
      tag: 'Word forms',
      difficulty: Difficulty.EASY,
      prompt: 'The marketing team must submit a _______ proposal before Friday afternoon.',
      options: [
        { label: 'A', content: 'revise' },
        { label: 'B', content: 'revised' },
        { label: 'C', content: 'revision' },
        { label: 'D', content: 'revising' },
      ],
      correct: 'B',
      summary: 'A past participle adjective ("revised") is needed to modify the noun "proposal".',
      grammarNote: 'Participle adjectives: "revised proposal" = đề xuất đã được chỉnh sửa.',
      viSummary: 'Cần tính từ dạng V-ed ("revised") đứng trước danh từ "proposal" mang nghĩa bị động.',
    },
    {
      topic: 'Finance',
      type: 'Tenses',
      tag: 'Tenses',
      difficulty: Difficulty.MEDIUM,
      prompt: 'By the time the auditors arrive next Monday, the accounting staff _______ all quarterly records.',
      options: [
        { label: 'A', content: 'will have verified' },
        { label: 'B', content: 'verified' },
        { label: 'C', content: 'are verifying' },
        { label: 'D', content: 'verify' },
      ],
      correct: 'A',
      summary: '"By the time + present simple" signals the future perfect tense ("will have + V3").',
      grammarNote: 'By the time + S + V(present), S + will have + V3/ed.',
      viSummary: 'Cấu trúc "By the time + hiện tại đơn" đi với thì tương lai hoàn thành (will have + V3).',
    },
    {
      topic: 'Human Resources',
      type: 'Prepositions',
      tag: 'Prepositions',
      difficulty: Difficulty.EASY,
      prompt: 'All newly hired employees are required to attend an orientation session _______ Monday morning.',
      options: [
        { label: 'A', content: 'in' },
        { label: 'B', content: 'at' },
        { label: 'C', content: 'on' },
        { label: 'D', content: 'by' },
      ],
      correct: 'C',
      summary: 'Use "on" with specific days or parts of a specific day (on Monday morning).',
      grammarNote: 'Prepositions of time: on + day / day + part of day.',
      viSummary: 'Dùng giới từ "on" trước thứ trong tuần hoặc buổi của một ngày cụ thể.',
    },
    {
      topic: 'Technology',
      type: 'Vocabulary',
      tag: 'Vocabulary',
      difficulty: Difficulty.MEDIUM,
      prompt: 'To protect sensitive client data, the IT department will _______ a two-factor authentication system next month.',
      options: [
        { label: 'A', content: 'implement' },
        { label: 'B', content: 'attend' },
        { label: 'C', content: 'resign' },
        { label: 'D', content: 'hesitate' },
      ],
      correct: 'A',
      summary: '"Implement a system" is the standard business collocation meaning to put a system into operation.',
      vocabularyNote: 'Collocation: implement a system / policy / strategy.',
      viSummary: '"Implement" (triển khai) kết hợp tự nhiên với "a system" trong ngữ cảnh CNTT.',
    },
    {
      topic: 'Office',
      type: 'Sentence structure',
      tag: 'Sentence structure',
      difficulty: Difficulty.HARD,
      prompt: '_______ the heavy rain this morning, all regional managers arrived at the seminar on time.',
      options: [
        { label: 'A', content: 'Although' },
        { label: 'B', content: 'Despite' },
        { label: 'C', content: 'Because' },
        { label: 'D', content: 'Even though' },
      ],
      correct: 'B',
      summary: '"Despite" is a preposition followed by a noun phrase ("the heavy rain"), whereas "Although" and "Even though" require a full clause.',
      grammarNote: 'Despite / In spite of + Noun Phrase vs. Although / Even though + Clause.',
      viSummary: 'Sau chỗ trống là cụm danh từ "the heavy rain" nên dùng giới từ "Despite".',
    },
  ];

  for (let i = 0; i < 30; i++) {
    const tpl = part5Bank[i % part5Bank.length];
    await prisma.question.create({
      data: {
        testSectionId: sectionRecords.get(5),
        part: 5,
        questionNumber: qNum++,
        questionType: tpl.type,
        difficulty: tpl.difficulty,
        topic: tpl.topic,
        prompt: tpl.prompt,
        correctOption: tpl.correct,
        options: { create: tpl.options },
        explanation: {
          create: {
            summary: tpl.summary,
            distractorAnalysis: {
              A: 'Check part of speech, tense, or collocation.',
              B: 'Verify grammatical agreement with surrounding words.',
              C: 'Confirm preposition or conjunction usage.',
              D: 'Does not fit the syntactic structure.',
            },
            grammarNote: tpl.grammarNote,
            vocabularyNote: tpl.vocabularyNote,
            viSummary: tpl.viSummary,
          },
        },
        questionTags: {
          create: [
            { tagId: tagMap.get('Grammar')! },
            { tagId: tagMap.get(tpl.tag)! },
          ],
        },
      },
    });
  }

  // --- PART 6 (16 Questions = 4 Passages x 4 Blanks) ---
  const part6Passage = `To: All Regional Sales Representatives
From: Elena Rostova, VP of Sales
Subject: Updated Travel Reimbursement Policy

Starting next month, all travel expenses must be submitted through our new online portal within ten business days of your return. Please ensure that itemized receipts are [1] _______ to every claim.

In addition, hotel bookings exceeding $200 per night require [2] _______ approval from your department manager. This change helps us [3] _______ our annual travel budget more effectively. [4] _______`;

  const part6Items = [
    {
      prompt: 'Blank [1]: Please ensure that itemized receipts are _______ to every claim.',
      options: [
        { label: 'A', content: 'attached' },
        { label: 'B', content: 'attaching' },
        { label: 'C', content: 'attachment' },
        { label: 'D', content: 'attach' },
      ],
      correct: 'A',
      tag: 'Word forms',
    },
    {
      prompt: 'Blank [2]: hotel bookings exceeding $200 per night require _______ approval.',
      options: [
        { label: 'A', content: 'prior' },
        { label: 'B', content: 'formerly' },
        { label: 'C', content: 'ahead' },
        { label: 'D', content: 'early' },
      ],
      correct: 'A',
      tag: 'Vocabulary',
    },
    {
      prompt: 'Blank [3]: This change helps us _______ our annual travel budget more effectively.',
      options: [
        { label: 'A', content: 'manage' },
        { label: 'B', content: 'managed' },
        { label: 'C', content: 'management' },
        { label: 'D', content: 'managing' },
      ],
      correct: 'A',
      tag: 'Grammar',
    },
    {
      prompt: 'Blank [4]: Choose the best sentence to complete the memo.',
      options: [
        { label: 'A', content: 'If you have questions about the portal, please contact Finance.' },
        { label: 'B', content: 'The office cafeteria will be closed for renovations.' },
        { label: 'C', content: 'Last year’s holiday party was a great success.' },
        { label: 'D', content: 'Please turn off the lights before leaving.' },
      ],
      correct: 'A',
      tag: 'Sentence structure',
    },
  ];

  for (let g = 0; g < 4; g++) {
    const group = await prisma.questionGroup.create({
      data: {
        testSectionId: sectionRecords.get(6),
        part: 6,
        title: `Internal Memo: Travel Policy (#${g + 1})`,
        passageType: 'text_completion',
        passageText: part6Passage,
        orderIndex: g + 1,
      },
    });
    for (const item of part6Items) {
      await prisma.question.create({
        data: {
          testSectionId: sectionRecords.get(6),
          questionGroupId: group.id,
          part: 6,
          questionNumber: qNum++,
          questionType: 'Text Completion',
          difficulty: Difficulty.MEDIUM,
          topic: 'Finance',
          prompt: item.prompt,
          correctOption: item.correct,
          options: { create: item.options },
          explanation: {
            create: {
              summary: `Option (${item.correct}) fits both the grammar and the context of the memo.`,
              distractorAnalysis: {
                A: 'Matches the grammatical slot and memo topic.',
                B: 'Incorrect word form or irrelevant topic.',
                C: 'Grammatically incompatible with the surrounding structure.',
                D: 'Out of context for this business memo.',
              },
              viSummary: 'Đọc cả câu chứa chỗ trống và câu liền trước/sau để chọn đáp án chính xác.',
            },
          },
          questionTags: {
            create: [{ tagId: tagMap.get(item.tag)! }],
          },
        },
      });
    }
  }

  // --- PART 7 (54 Questions: Single, Double, and Triple Passages) ---
  const singlePassage = `[NOTICE]
GreenLeaf Logistics is pleased to announce the opening of its new automated distribution center in Austin, Texas, on May 15. The 120,000-square-foot facility will reduce regional shipping times by up to 40 percent. Local businesses interested in touring the facility may register on our website before May 10.`;

  const doublePassage = `[DOCUMENT 1: EMAIL]
From: Marco Silva <msilva@brighttech.example>
To: Customer Support <support@officesupply.example>
Subject: Order #48291 Discrepancy

Hello,
We received our order of 20 ergonomic office chairs this morning, but 3 of the boxes contained standard task chairs instead. Could you arrange a replacement shipment by Friday? We have new staff starting next Monday.

[DOCUMENT 2: SHIPPING INVOICE]
Order #48291 — OfficeSupply Direct
Item A: Ergonomic Mesh Chair (Qty ordered: 20, Qty packed: 17)
Item B: Standard Task Chair (Qty ordered: 0, Qty packed: 3)
Note: Express courier replacement available within 48 hours at no extra charge.`;

  const triplePassage = `[DOCUMENT 1: CONFERENCE SCHEDULE]
Annual FinTech Summit — October 14
09:00 AM: Opening Keynote (Main Hall) — Dr. Priya Nair
10:30 AM: Panel: Cross-Border Payments (Room 204)
01:00 PM: Workshop: AI Fraud Detection (Room 108)

[DOCUMENT 2: EMAIL]
To: Registered Attendees
From: Summit Organizers
Please note that Dr. Priya Nair’s flight was delayed, so the Opening Keynote will swap timeslots with the Cross-Border Payments panel. Both sessions remain in their originally assigned rooms.

[DOCUMENT 3: ATTENDEE FEEDBACK FORM]
Name: Kenji Watanabe
Session Attended at 09:00 AM: Cross-Border Payments
Comment: Very informative discussion, though Room 204 was slightly crowded.`;

  const part7Sets = [
    {
      passageType: 'single',
      title: 'Single Passage: Distribution Center Notice',
      passageText: singlePassage,
      topic: 'Transportation',
      items: [
        {
          prompt: 'What is the purpose of the notice?',
          type: 'Main idea',
          options: [
            { label: 'A', content: 'To announce a new distribution facility' },
            { label: 'B', content: 'To advertise a job fair' },
            { label: 'C', content: 'To apologize for shipping delays' },
            { label: 'D', content: 'To relocate company headquarters' },
          ],
          correct: 'A',
          tag: 'Main idea',
        },
        {
          prompt: 'By what percentage are regional shipping times expected to drop?',
          type: 'Specific information',
          options: [
            { label: 'A', content: '15 percent' },
            { label: 'B', content: '25 percent' },
            { label: 'C', content: '40 percent' },
            { label: 'D', content: '50 percent' },
          ],
          correct: 'C',
          tag: 'Specific information',
        },
        {
          prompt: 'What must businesses do to tour the facility?',
          type: 'Specific information',
          options: [
            { label: 'A', content: 'Call the Austin office' },
            { label: 'B', content: 'Register online before May 10' },
            { label: 'C', content: 'Pay a registration fee' },
            { label: 'D', content: 'Submit a shipping invoice' },
          ],
          correct: 'B',
          tag: 'Specific information',
        },
      ],
    },
    {
      passageType: 'double',
      title: 'Double Passage: Order Discrepancy & Invoice',
      passageText: doublePassage,
      topic: 'Customer Service',
      items: [
        {
          prompt: 'Why did Marco Silva write the email?',
          type: 'Main idea',
          options: [
            { label: 'A', content: 'To cancel an order of office desks' },
            { label: 'B', content: 'To report incorrect items in a delivery' },
            { label: 'C', content: 'To request a discount on future orders' },
            { label: 'D', content: 'To confirm a Monday meeting' },
          ],
          correct: 'B',
          tag: 'Main idea',
        },
        {
          prompt: 'According to the invoice, how many ergonomic chairs were actually packed?',
          type: 'Specific information',
          options: [
            { label: 'A', content: '3' },
            { label: 'B', content: '17' },
            { label: 'C', content: '20' },
            { label: 'D', content: '48' },
          ],
          correct: 'B',
          tag: 'Specific information',
        },
        {
          prompt: 'What is indicated about the replacement shipment?',
          type: 'Inference',
          options: [
            { label: 'A', content: 'It will cost extra for express delivery.' },
            { label: 'B', content: 'It can arrive within 48 hours free of charge.' },
            { label: 'C', content: 'It will be delayed until next month.' },
            { label: 'D', content: 'It must be picked up at the warehouse.' },
          ],
          correct: 'B',
          tag: 'Inference',
        },
      ],
    },
    {
      passageType: 'triple',
      title: 'Triple Passage: FinTech Summit Schedule, Update & Feedback',
      passageText: triplePassage,
      topic: 'Meetings',
      items: [
        {
          prompt: 'At what time did Dr. Priya Nair’s keynote actually begin?',
          type: 'Inference',
          options: [
            { label: 'A', content: '09:00 AM' },
            { label: 'B', content: '10:30 AM' },
            { label: 'C', content: '01:00 PM' },
            { label: 'D', content: '02:30 PM' },
          ],
          correct: 'B',
          tag: 'Inference',
        },
        {
          prompt: 'In which room did Kenji Watanabe attend the 09:00 AM session?',
          type: 'Reference questions',
          options: [
            { label: 'A', content: 'Main Hall' },
            { label: 'B', content: 'Room 108' },
            { label: 'C', content: 'Room 204' },
            { label: 'D', content: 'Room 301' },
          ],
          correct: 'C',
          tag: 'Reference questions',
        },
        {
          prompt: 'What did Kenji Watanabe note about the room?',
          type: 'Specific information',
          options: [
            { label: 'A', content: 'The projector malfunctioned.' },
            { label: 'B', content: 'It was slightly crowded.' },
            { label: 'C', content: 'It was too cold.' },
            { label: 'D', content: 'The audio was unclear.' },
          ],
          correct: 'B',
          tag: 'Specific information',
        },
      ],
    },
  ];

  // 18 sets x 3 questions = 54 questions for Part 7
  for (let g = 0; g < 18; g++) {
    const set = part7Sets[g % part7Sets.length];
    const group = await prisma.questionGroup.create({
      data: {
        testSectionId: sectionRecords.get(7),
        part: 7,
        title: `${set.title} (#${g + 1})`,
        passageType: set.passageType,
        passageText: set.passageText,
        orderIndex: g + 1,
      },
    });
    for (const item of set.items) {
      await prisma.question.create({
        data: {
          testSectionId: sectionRecords.get(7),
          questionGroupId: group.id,
          part: 7,
          questionNumber: qNum++,
          questionType: item.type,
          difficulty: set.passageType === 'triple' ? Difficulty.HARD : Difficulty.MEDIUM,
          topic: set.topic,
          prompt: item.prompt,
          correctOption: item.correct,
          options: { create: item.options },
          explanation: {
            create: {
              summary: `Cross-referencing the passage confirms (${item.correct}).`,
              distractorAnalysis: {
                A: 'Check dates, numbers, and names in the passage.',
                B: 'Verify against all documents in the set.',
                C: 'Ensure no detail was swapped or misread.',
                D: 'Not supported by the text.',
              },
              viSummary: 'Đọc câu hỏi trước, định vị từ khóa trong đoạn văn để tiết kiệm thời gian.',
            },
          },
          questionTags: {
            create: [
              { tagId: tagMap.get(item.tag)! },
              { tagId: tagMap.get('Reading speed')! },
            ],
          },
        },
      });
    }
  }

  console.log(`Seeded full 200-question TOEIC Mock Test (${qNum - 1} questions) + 16 vocabulary flashcards across 12 collections.`);
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
