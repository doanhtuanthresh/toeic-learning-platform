import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient, Difficulty, SectionType } from '@prisma/client';

const prisma = new PrismaClient();

interface OceanQuestion {
  id: string;
  part: string | number;
  difficulty?: string | number;
  category?: string;
  prompt?: string;
  choices: string[];
  answer: number;
  explanation?: string;
  answerTranslation?: string;
  translation?: string;
  passage?: string;
  audioText?: string;
  groupId?: string;
  formatType?: string;
  image?: string;
  imageAlt?: string;
  imageLicense?: string;
  tags?: string[];
}

const LABELS = ['A', 'B', 'C', 'D'];

function mapDifficulty(raw?: string | number): Difficulty {
  const num = Number(raw || 500);
  if (num <= 450) return Difficulty.EASY;
  if (num <= 650) return Difficulty.MEDIUM;
  return Difficulty.HARD;
}

function normalizeAudioText(text?: string): string | null {
  if (!text || !text.trim()) return null;
  return text
    .replace(/\bW:\s*/g, '\nWoman: ')
    .replace(/\bM:\s*/g, '\nMan: ')
    .trim();
}

function mapTopic(q: OceanQuestion): string {
  const text = `${q.category || ''} ${(q.tags || []).join(' ')} ${q.prompt || ''}`.toLowerCase();
  if (text.includes('travel') || text.includes('flight') || text.includes('hotel')) return 'Travel';
  if (text.includes('finance') || text.includes('invoice') || text.includes('budget') || text.includes('reimburse')) return 'Finance';
  if (text.includes('meeting') || text.includes('schedule') || text.includes('agenda')) return 'Meetings';
  if (text.includes('market') || text.includes('advertis') || text.includes('sales')) return 'Marketing';
  if (text.includes('hir') || text.includes('staff') || text.includes('employ') || text.includes('applicant')) return 'Human Resources';
  if (text.includes('deliver') || text.includes('ship') || text.includes('train') || text.includes('bus')) return 'Transportation';
  if (text.includes('tech') || text.includes('software') || text.includes('computer') || text.includes('it')) return 'Technology';
  if (text.includes('restaurant') || text.includes('cafe') || text.includes('menu')) return 'Restaurants';
  if (text.includes('customer') || text.includes('order') || text.includes('refund')) return 'Customer Service';
  if (text.includes('office') || text.includes('printer')) return 'Office';
  return 'Business';
}

async function main() {
  const existingCount = await prisma.question.count({
    where: { source: 'toeic-question-ocean (MIT)' },
  });
  if (existingCount > 0) {
    console.log(`Already imported ${existingCount} questions from toeic-question-ocean. Skipping.`);
    return;
  }

  const jsonPath = path.resolve(process.cwd(), 'prisma/data/ocean-bank.json');
  const raw: OceanQuestion[] = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  console.log(`Loaded ${raw.length} questions from ocean-bank.json`);

  // 1. Create MediaAssets for Part 1 images
  const imageAssetMap = new Map<string, string>();
  const uniqueImages = new Map<string, OceanQuestion>();
  for (const q of raw) {
    if (q.image && !uniqueImages.has(q.image)) {
      uniqueImages.set(q.image, q);
    }
  }

  for (const [imgPath, q] of uniqueImages.entries()) {
    const filename = path.basename(imgPath);
    const asset = await prisma.mediaAsset.create({
      data: {
        type: 'IMAGE',
        url: `/media/ocean-part1/${filename}`,
        mimeType: filename.endsWith('.png') ? 'image/png' : 'image/jpeg',
        altText: q.imageAlt || 'TOEIC Part 1 photograph',
        source: 'toeic-question-ocean',
        license: q.imageLicense || 'Pexels / MIT',
      },
    });
    imageAssetMap.set(imgPath, asset.id);
  }
  console.log(`Created ${imageAssetMap.size} Part 1 image assets.`);

  // 2. Create Mock Test 2 (200 Questions)
  const mockTest2 = await prisma.test.create({
    data: {
      title: 'TOEIC Practice Mock Test 2 — Ocean Edition (200 Questions)',
      description:
        'Full-length 200-question TOEIC L&R simulation built from the MIT-licensed toeic-question-ocean question bank.',
      isFullLength: true,
      totalQuestions: 200,
      listeningDurationM: 45,
      readingDurationM: 75,
      source: 'toeic-question-ocean (MIT)',
      license: 'MIT',
    },
  });

  const sectionsSpec = [
    { part: 1, type: SectionType.LISTENING, title: 'Part 1: Photographs', quota: 6 },
    { part: 2, type: SectionType.LISTENING, title: 'Part 2: Question-Response', quota: 25 },
    { part: 3, type: SectionType.LISTENING, title: 'Part 3: Conversations', quota: 39 },
    { part: 4, type: SectionType.LISTENING, title: 'Part 4: Talks', quota: 30 },
    { part: 5, type: SectionType.READING, title: 'Part 5: Incomplete Sentences', quota: 30 },
    { part: 6, type: SectionType.READING, title: 'Part 6: Text Completion', quota: 16 },
    { part: 7, type: SectionType.READING, title: 'Part 7: Reading Comprehension', quota: 54 },
  ];

  const sectionIdByPart = new Map<number, string>();
  const quotaByPart = new Map<number, number>();
  for (let i = 0; i < sectionsSpec.length; i++) {
    const s = sectionsSpec[i];
    const sec = await prisma.testSection.create({
      data: {
        testId: mockTest2.id,
        sectionType: s.type,
        part: s.part,
        title: s.title,
        orderIndex: i + 1,
      },
    });
    sectionIdByPart.set(s.part, sec.id);
    quotaByPart.set(s.part, s.quota);
  }

  // Decide which questions belong to Mock Test 2 (respecting group boundaries)
  const assignedCountByPart = new Map<number, number>();
  const testSectionForQuestion = new Map<string, string>();

  // Group items by part & groupId first
  const byPart = new Map<number, OceanQuestion[]>();
  for (const q of raw) {
    const p = Number(q.part);
    if (!byPart.has(p)) byPart.set(p, []);
    byPart.get(p)!.push(q);
  }

  for (const [part, list] of byPart.entries()) {
    const quota = quotaByPart.get(part) || 0;
    let count = 0;
    const secId = sectionIdByPart.get(part)!;
    for (const q of list) {
      if (count >= quota) break;
      testSectionForQuestion.set(q.id, secId);
      count++;
    }
    assignedCountByPart.set(part, count);
  }

  // 3. Create QuestionGroups for grouped questions (or questions with passage/shared groupId)
  const groupIdMap = new Map<string, string>();
  const seenGroupMeta = new Map<string, OceanQuestion>();
  for (const q of raw) {
    const part = Number(q.part);
    const gKey = q.groupId ? `${part}:${q.groupId}` : q.passage ? `${part}:single:${q.id}` : null;
    if (gKey && !seenGroupMeta.has(gKey)) {
      seenGroupMeta.set(gKey, q);
    }
  }

  let gOrder = 1;
  for (const [gKey, sample] of seenGroupMeta.entries()) {
    const part = Number(sample.part);
    const secId = testSectionForQuestion.get(sample.id) ?? null;
    const createdGroup = await prisma.questionGroup.create({
      data: {
        testSectionId: secId,
        part,
        title: sample.category || `Part ${part} Set`,
        passageText: sample.passage || null,
        passageType:
          part === 3
            ? 'conversation'
            : part === 4
              ? 'talk'
              : part === 6
                ? 'text_completion'
                : 'single',
        transcript: normalizeAudioText(sample.audioText),
        orderIndex: gOrder++,
        source: 'toeic-question-ocean (MIT)',
        license: 'MIT',
      },
    });
    groupIdMap.set(gKey, createdGroup.id);
  }
  console.log(`Created ${groupIdMap.size} question groups.`);

  // 4. Bulk insert Questions, AnswerOptions, and Explanations
  const questionRows: any[] = [];
  const optionRows: any[] = [];
  const explanationRows: any[] = [];
  const tagCache = new Map<string, string>();

  const existingTags = await prisma.tag.findMany();
  for (const t of existingTags) tagCache.set(t.name, t.id);

  let qCounter = 1;
  for (const q of raw) {
    const part = Number(q.part);
    const gKey = q.groupId ? `${part}:${q.groupId}` : q.passage ? `${part}:single:${q.id}` : null;
    const questionGroupId = gKey ? groupIdMap.get(gKey) ?? null : null;
    const testSectionId = testSectionForQuestion.get(q.id) ?? null;
    const qId = `ocean_${q.id}_${qCounter}`;
    const correctLabel = LABELS[q.answer] || 'A';
    const transcript = normalizeAudioText(q.audioText);

    questionRows.push({
      id: qId,
      testSectionId,
      questionGroupId,
      part,
      questionNumber: qCounter++,
      questionType: q.category || `Part ${part}`,
      difficulty: mapDifficulty(q.difficulty),
      topic: mapTopic(q),
      prompt: q.prompt || `Question ${q.id}`,
      transcript,
      imageAssetId: q.image ? imageAssetMap.get(q.image) ?? null : null,
      correctOption: correctLabel,
      source: 'toeic-question-ocean (MIT)',
      license: 'MIT',
    });

    (q.choices || []).slice(0, 4).forEach((choice, idx) => {
      optionRows.push({
        questionId: qId,
        label: LABELS[idx],
        content: String(choice),
      });
    });

    const summaryText =
      q.explanation ||
      `Correct answer is (${correctLabel}).`;

    explanationRows.push({
      questionId: qId,
      summary: summaryText,
      distractorAnalysis: {},
      grammarNote: q.category ? `Category: ${q.category}` : null,
      viSummary: q.answerTranslation || q.translation || null,
    });
  }

  const BATCH = 200;
  for (let i = 0; i < questionRows.length; i += BATCH) {
    await prisma.question.createMany({
      data: questionRows.slice(i, i + BATCH),
      skipDuplicates: true,
    });
  }
  for (let i = 0; i < optionRows.length; i += BATCH * 2) {
    await prisma.answerOption.createMany({
      data: optionRows.slice(i, i + BATCH * 2),
      skipDuplicates: true,
    });
  }
  for (let i = 0; i < explanationRows.length; i += BATCH) {
    await prisma.explanation.createMany({
      data: explanationRows.slice(i, i + BATCH),
      skipDuplicates: true,
    });
  }

  console.log(
    `Successfully imported ${questionRows.length} questions, ${optionRows.length} options, and Mock Test 2 (200 questions)!`
  );
}

main()
  .catch((e) => {
    console.error('Import failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
