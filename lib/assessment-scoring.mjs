import questions from './assessment-questions.json' with { type: 'json' };

export function scoreAssessment(type, answers) {
  const items = questions[type];
  if (!items || !Array.isArray(answers) || answers.length !== items.length ||
      answers.some((answer, index) => !Number.isInteger(answer) || answer < 1 || answer > items[index].options.length)) {
    throw new Error('Invalid assessment answers');
  }
  if (type === 'hartman') {
    const counts = [0, 0, 0, 0];
    answers.forEach(answer => { counts[answer - 1]++; });
    return { counts, percentages: counts.map(count => count / items.length * 100) };
  }
  if (type === 'leadership') {
    const scores = {};
    items.forEach((item, index) => {
      const answer = answers[index];
      scores[item.dimension] = (scores[item.dimension] || 0) +
        (item.scoringType === 'A' ? Number(answer <= 2) : Number(answer >= 4));
    });
    return { scores };
  }
  const dimensions = {};
  items.forEach((item, index) => {
    const dimension = String(item.dimension || '').toUpperCase();
    if (!dimensions[dimension]) dimensions[dimension] = { sum: 0, count: 0 };
    dimensions[dimension].sum += answers[index] - 1;
    dimensions[dimension].count++;
  });
  const sum = answers.reduce((total, answer) => total + answer - 1, 0);
  const positive = answers.filter(answer => answer > 1).length;
  return {
    dimensions: Object.fromEntries(Object.entries(dimensions).map(([dimension, values]) => [dimension, Number((values.sum / values.count).toFixed(2))])),
    gsi: Number((sum / items.length).toFixed(2)),
    pst: positive,
    psdi: positive ? Number((sum / positive).toFixed(2)) : 0,
  };
}
