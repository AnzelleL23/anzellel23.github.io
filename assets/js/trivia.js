(() => {
  'use strict';
  const root = document.getElementById('trivia-break');
  if (!root) return;

  let questions;
  try {
    questions = JSON.parse(root.dataset.questions);
  } catch (_) {
    return;
  }
  if (!Array.isArray(questions)) return;
  questions = questions.filter(q => q && typeof q.id === 'string' &&
    typeof q.question === 'string' && Array.isArray(q.options) &&
    q.options.length >= 2 && q.options.every(x => typeof x === 'string') &&
    new Set(q.options).size === q.options.length && q.options.includes(q.answer));
  if (!questions.length || new Set(questions.map(q => q.id)).size !== questions.length) return;

  const find = selector => root.querySelector(selector);
  const ui = {
    game: find('[data-trivia-game]'), category: find('[data-trivia-category]'),
    question: find('[data-trivia-question]'), options: find('[data-trivia-options]'),
    feedback: find('[data-trivia-feedback]'), score: find('[data-trivia-score]'),
    next: find('[data-trivia-next]'), intro: find('[data-trivia-intro]'),
    progress: find('[data-trivia-progress]'), results: find('[data-trivia-results]'),
    resultsTitle: find('[data-trivia-results-title]'), finalScore: find('[data-trivia-final-score]'),
    resultMessage: find('[data-trivia-result-message]'), restart: find('[data-trivia-restart]'),
    more: find('[data-trivia-more]')
  };
  // A fresh random round on each page load or restart; no repeats within a round.
  let round;
  let total;
  let correct = 0;
  let answered = 0;
  let streak = 0;
  let locked = false;
  let finished = false;
  let current;

  function shuffle(items) {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  // Edit these six messages to personalise the results screen (scores 0 to 5).
  const resultMessages = [
    'A warm-up round! At least the only way to go from here is up!',
    'One on the board! Every quizzer has to start from somewhere!',
    'Two in the bag! Hope that you learned something new!',
    'Solid effort! You passed the quiz!',
    'So close! Definitely do not want to go against you in a quiz!',
    'A clean sweep! Reach out to me if you are ever in Singapore for a pub quiz!'
  ];

  function showResults() {
    if (finished || answered !== total) return;
    finished = true;
    ui.game.hidden = true;
    ui.category.textContent = '';
    ui.intro.hidden = true;
    ui.finalScore.textContent = `${correct} / ${total}`;
    ui.resultMessage.textContent = total === 5 ? resultMessages[correct] :
      (correct === total ? 'A clean sweep! Nicely done.' : 'Thanks for playing! A few more facts for your next pub quiz.');
    ui.more.hidden = true;
    ui.results.hidden = false;
    ui.resultsTitle.focus();
  }

  function updateScore() {
    ui.score.textContent = `${correct}/${answered} correct · Streak: ${streak}`;
  }

  function answer(choice) {
    if (locked || finished) return;
    locked = true;
    answered++;
    const won = choice === current.answer;
    if (won) { correct++; streak++; } else { streak = 0; }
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
    ui.feedback.textContent = message + (current.explanation ? ` ${current.explanation}` : '');
    ui.next.textContent = answered === total ? 'See results →' : 'Next question →';
    ui.next.disabled = false;
    updateScore();
    // Keep keyboard focus useful when the selected answer becomes disabled.
    ui.next.focus();
  }

  function render(moveFocus = false) {
    current = round[answered];
    locked = false;
    ui.category.textContent = current.category || 'General knowledge';
    ui.progress.textContent = `Question ${answered + 1} of ${total}`;
    ui.question.textContent = current.question;
    ui.feedback.textContent = '';
    ui.next.textContent = 'Next question →';
    ui.next.disabled = true;
    ui.options.replaceChildren();
    for (const option of shuffle(current.options)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'trivia-break__option';
      button.textContent = option;
      button.dataset.answer = option;
      button.addEventListener('click', () => answer(option));
      ui.options.appendChild(button);
    }
    updateScore();
    if (moveFocus) ui.question.focus();
  }

  ui.next.addEventListener('click', () => {
    if (!locked || finished) return;
    if (answered === total) showResults();
    else render(true);
  });
  function startRound(moveFocus = false) {
    round = shuffle(questions).slice(0, 5);
    total = round.length;
    correct = 0;
    answered = 0;
    streak = 0;
    locked = false;
    finished = false;
    ui.results.hidden = true;
    ui.finalScore.textContent = '';
    ui.resultMessage.textContent = '';
    ui.intro.hidden = false;
    ui.more.hidden = false;
    ui.game.hidden = false;
    render(moveFocus);
  }

  ui.restart.addEventListener('click', () => {
    if (finished) startRound(true);
  });
  startRound();
})();
