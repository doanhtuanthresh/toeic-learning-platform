import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const LABELS = ['A', 'B', 'C', 'D'];

const CATEGORY_EN: Record<string, string> = {
  '圖片描述': 'Photograph Description',
  '介系詞': 'Prepositions',
  '動詞時態': 'Verb Tenses',
  '時態': 'Verb Tenses',
  '詞性': 'Word Forms',
  '連接詞': 'Conjunctions',
  '關係代名詞': 'Relative Pronouns',
  '被動語態': 'Passive Voice',
  '主謂一致': 'Subject-Verb Agreement',
  '單字': 'Vocabulary',
  '片語': 'Phrasal Verbs & Idioms',
  '電子郵件': 'Business Email',
  '公告': 'Notice / Announcement',
  '會議安排': 'Meeting Schedule',
  '廣告': 'Advertisement',
  '商業書信': 'Business Letter',
  '閱讀理解': 'Reading Comprehension',
  '克漏字': 'Text Completion',
};

function mapCategoryEn(cat: string | undefined, part: number): string {
  if (!cat) return `TOEIC Part ${part}`;
  for (const [zh, en] of Object.entries(CATEGORY_EN)) {
    if (cat.includes(zh)) return en;
  }
  // If it contains CJK characters and wasn't mapped, fall back to English Part label
  if (/[\u4e00-\u9fff]/.test(cat)) {
    return `TOEIC Part ${part}`;
  }
  return cat;
}

function buildEnglishSummary(part: number, correctLabel: string, correctText: string, catEn: string): string {
  const quote = correctText ? ` ("${correctText}")` : '';
  switch (part) {
    case 1:
      return `Correct option is (${correctLabel})${quote}. It accurately describes the people, objects, and actions shown in the photograph.`;
    case 2:
      return `Correct response is (${correctLabel})${quote}. It directly and logically answers the spoken question without falling for sound-alike or topic-shift distractors.`;
    case 3:
      return `Correct answer is (${correctLabel})${quote}. This detail is directly supported by the conversation.`;
    case 4:
      return `Correct answer is (${correctLabel})${quote}. This information is stated in the spoken announcement or talk.`;
    case 5:
      return `Correct answer is (${correctLabel})${quote}. It satisfies the ${catEn.toLowerCase()} and contextual requirements of the sentence.`;
    case 6:
      return `Correct answer is (${correctLabel})${quote}. It best fits both the sentence grammar and the surrounding passage context.`;
    case 7:
      return `Correct answer is (${correctLabel})${quote}. This answer is supported by the information in the reading passage.`;
    default:
      return `Correct answer is (${correctLabel})${quote}.`;
  }
}

function buildViNote(part: number, catEn: string): string {
  switch (part) {
    case 1:
      return 'Part 1: Quan sát kỹ người, đồ vật và hành động chính trong ảnh; loại các câu sai động từ hoặc sai đối tượng.';
    case 2:
      return 'Part 2: Nghe kỹ từ để hỏi (Wh-/Yes-No/Đề nghị) ở đầu câu và tránh bẫy lặp từ đồng âm.';
    case 3:
      return 'Part 3: Đọc lướt 3 câu hỏi trước khi nghe, chú ý ai nói gì và thông tin đổi ý ở cuối hội thoại.';
    case 4:
      return 'Part 4: Tập trung vào mục đích bài nói, địa điểm, thời gian và yêu cầu hành động cho người nghe.';
    case 5:
      return `Part 5 (${catEn}): Xác định từ loại/thì/giới từ cần điền dựa vào cấu trúc trước và sau chỗ trống.`;
    case 6:
      return 'Part 6: Kết hợp ngữ pháp tại chỗ trống và mạch ý của câu liền trước/liền sau trong đoạn văn.';
    case 7:
      return 'Part 7: Đọc câu hỏi trước, định vị từ khóa (tên riêng, số liệu, ngày tháng) và đối chiếu cách diễn đạt đồng nghĩa (paraphrase).';
    default:
      return 'Xem lại câu hỏi và ghi chú từ vựng trọng tâm.';
  }
}

async function main() {
  const jsonPath = path.resolve(process.cwd(), 'prisma/data/ocean-bank.json');
  const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as Array<{
    id: string;
    part: string | number;
    category?: string;
    choices: string[];
    answer: number;
  }>;

  const oceanQuestions = await prisma.question.findMany({
    where: { source: 'toeic-question-ocean (MIT)' },
    select: { id: true, part: true, correctOption: true },
  });

  const rawByIdx = new Map<string, (typeof raw)[0]>();
  raw.forEach((q, idx) => {
    rawByIdx.set(`ocean_${q.id}_${idx + 1}`, q);
  });

  console.log(`Updating ${oceanQuestions.length} Ocean explanations & categories to English/Vietnamese...`);

  const BATCH = 50;
  for (let i = 0; i < oceanQuestions.length; i += BATCH) {
    const slice = oceanQuestions.slice(i, i + BATCH);
    await Promise.all(
      slice.map(async (q) => {
        const orig = rawByIdx.get(q.id);
        const part = Number(q.part);
        const catEn = mapCategoryEn(orig?.category, part);
        const ansIdx = LABELS.indexOf(q.correctOption);
        const correctText = orig?.choices?.[ansIdx >= 0 ? ansIdx : 0] || '';
        const summary = buildEnglishSummary(part, q.correctOption, correctText, catEn);
        const viSummary = buildViNote(part, catEn);

        await prisma.question.update({
          where: { id: q.id },
          data: { questionType: catEn },
        });
        await prisma.explanation.updateMany({
          where: { questionId: q.id },
          data: {
            summary,
            grammarNote: `Focus: ${catEn}`,
            viSummary,
          },
        });
      })
    );
  }

  console.log('Done! All Ocean explanations & categories updated to English + Vietnamese.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
