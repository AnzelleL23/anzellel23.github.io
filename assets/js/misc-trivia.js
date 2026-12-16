(() => {
  'use strict';
  const root = document.getElementById('misc-trivia-quiz');
  if (!root) return;
  const find = name => root.querySelector(`[data-quiz-${name}]`);
  const ui = {};
  for (const name of ['notice', 'chooser', 'chooser-title', 'game', 'progress-text',
    'category', 'progress', 'question', 'options', 'feedback', 'score', 'next',
    'results', 'results-title', 'final-score', 'result-stats', 'result-message',
    'restart']) ui[name] = find(name);
  const startButtons = [...root.querySelectorAll('[data-quiz-start]')];
  const changeButtons = [...root.querySelectorAll('[data-quiz-change]')];

  function notice(message) {
    ui.notice.textContent = message;
    ui.notice.hidden = !message;
  }

  let questions;
  try { questions = JSON.parse(root.dataset.questions); } catch (_) { questions = []; }
  if (!Array.isArray(questions)) questions = [];
  const ids = new Set();
  questions = questions.filter(q => {
    if (!q || typeof q.id !== 'string' || !q.id || ids.has(q.id) ||
      typeof q.question !== 'string' || !q.question || !Array.isArray(q.options) ||
      q.options.length < 2 || !q.options.every(x => typeof x === 'string' && x) ||
      new Set(q.options).size !== q.options.length || !q.options.includes(q.answer)) return false;
    ids.add(q.id);
    return true;
  });
  for (const button of startButtons) button.disabled = questions.length < Number(button.dataset.quizStart);
  if (questions.length < 10) {
    ui.chooser.hidden = true;
    notice('The quiz is taking a short break. Please try again later.');
    return;
  }
  if (questions.length < 20) notice('The 10-question round is ready. More questions for the longer round are coming soon.');

  let phase = 'choose';
  let round = [];
  let chosenLength = 10;
  let answered = 0;
  let correct = 0;
  let streak = 0;
  let bestStreak = 0;
  let current;

  function shuffle(items) {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function updateScore() {
    ui.score.textContent = `${correct}/${answered} correct · Streak: ${streak}`;
    ui.progress.max = round.length;
    ui.progress.value = answered;
  }

  function renderQuestion(moveFocus) {
    phase = 'playing';
    current = round[answered];
    ui['progress-text'].textContent = `Question ${answered + 1} of ${round.length}`;
    ui.category.textContent = current.category || 'General knowledge';
    ui.question.textContent = current.question;
    ui.feedback.textContent = '';
    ui.next.textContent = 'Next question →';
    ui.next.disabled = true;
    ui.options.replaceChildren();
    for (const option of shuffle(current.options)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'misc-quiz__option';
      button.dataset.answer = option;
      button.textContent = option;
      button.addEventListener('click', () => answer(option));
      ui.options.appendChild(button);
    }
    updateScore();
    if (moveFocus) ui.question.focus();
  }

  function startRound(count) {
    if (!['choose', 'results'].includes(phase) || ![10, 20].includes(count) || questions.length < count) return;
    chosenLength = count;
    round = shuffle(questions).slice(0, count);
    answered = correct = streak = bestStreak = 0;
    ui.chooser.hidden = true;
    ui.results.hidden = true;
    ui.game.hidden = false;
    ui['final-score'].textContent = '';
    ui['result-stats'].textContent = '';
    ui['result-message'].textContent = '';
    notice('');
    renderQuestion(true);
  }

  function answer(choice) {
    if (phase !== 'playing') return;
    phase = 'answered';
    answered++;
    const won = choice === current.answer;
    if (won) { correct++; streak++; } else { streak = 0; }
    bestStreak = Math.max(bestStreak, streak);
    for (const button of ui.options.querySelectorAll('button')) {
      button.disabled = true;
      if (button.dataset.answer === current.answer) {
        button.classList.add('is-correct');
        button.textContent = `✓ ${button.dataset.answer}`;
      } else if (button.dataset.answer === choice) {
        button.classList.add('is-wrong');
        button.textContent = `✕ ${button.dataset.answer}`;
      }
    }
    const message = won ? (streak >= 3 ? `Correct! ${streak} in a row!` : 'Correct! Nicely done.') : `Good try! The answer is ${current.answer}.`;
    const explanation = typeof current.explanation === 'string' ? current.explanation : '';
    ui.feedback.textContent = message + (explanation ? ` ${explanation}` : '');
    ui.next.textContent = answered === round.length ? 'See results →' : 'Next question →';
    ui.next.disabled = false;
    updateScore();
    ui.next.focus({ preventScroll: true });
  }

  // Messages work for both quiz lengths: choose by the proportion correct.
  function resultMessage() {
    const fraction = correct / round.length;
    if (correct === 0) return 'A warm-up round! The only way from here is up.';
    if (fraction < 0.4) return 'A few new facts for your next pub quiz. Hope you learnt something interesting!';
    if (fraction < 0.6) return 'A solid start! There’s always another round to beat your score.';
    if (fraction < 0.8) return 'Nice work! It seems like you have a lot of random knowledge!';
    if (fraction < 1) return 'So close! I definitely wouldn’t want to go against you in a quiz.';
    return 'A clean sweep! Reach out to me if you are ever in Singapore for a pub quiz!';
  }

  function showResults() {
    if (phase !== 'answered' || answered !== round.length) return;
    phase = 'results';
    ui.game.hidden = true;
    ui.results.hidden = false;
    ui['final-score'].textContent = `${correct} / ${round.length}`;
    ui['final-score'].setAttribute('aria-label', `${correct} out of ${round.length}`);
    ui['result-stats'].textContent = `${Math.round(100 * correct / round.length)}% correct · Best streak: ${bestStreak}`;
    ui['result-message'].textContent = resultMessage();
    ui.restart.textContent = `Try another ${chosenLength} →`;
    ui['results-title'].focus();
  }

  function showChooser() {
    phase = 'choose';
    ui.game.hidden = true;
    ui.results.hidden = true;
    ui.chooser.hidden = false;
    notice(questions.length < 20 ? 'The 10-question round is ready. More questions for the longer round are coming soon.' : '');
    ui['chooser-title'].focus();
  }

  for (const button of startButtons) button.addEventListener('click', () => {
    if (phase === 'choose') startRound(Number(button.dataset.quizStart));
  });
  for (const button of changeButtons) button.addEventListener('click', showChooser);
  ui.next.addEventListener('click', () => {
    if (phase !== 'answered') return;
    if (answered === round.length) showResults();
    else renderQuestion(true);
  });
  ui.restart.addEventListener('click', () => {
    if (phase === 'results') startRound(chosenLength);
  });
})();
