'use strict';

const GAME_DURATION = 60;
const HIGH_SCORE_KEY = 'brainSpeedCalculatorHighScore';

const elements = {
  home: document.getElementById('home-screen'),
  game: document.getElementById('game-screen'),
  result: document.getElementById('result-screen'),
  bestScore: document.getElementById('best-score'),
  levelButtons: [...document.querySelectorAll('.level-option')],
  startButton: document.getElementById('start-button'),
  levelLabel: document.getElementById('game-level-label'),
  timerCard: document.getElementById('timer-card'),
  timerValue: document.getElementById('timer-value'),
  timerBar: document.getElementById('timer-bar'),
  scoreValue: document.getElementById('score-value'),
  question: document.getElementById('question-text'),
  answerForm: document.getElementById('answer-form'),
  answerInput: document.getElementById('answer-input'),
  submitButton: document.getElementById('submit-button'),
  feedback: document.getElementById('feedback'),
  quitButton: document.getElementById('quit-button'),
  finalScore: document.getElementById('final-score'),
  resultCopy: document.getElementById('result-copy'),
  newBest: document.getElementById('new-best'),
  playAgainButton: document.getElementById('play-again-button'),
  changeLevelButton: document.getElementById('change-level-button')
};

const state = {
  level: 'easy',
  score: 0,
  highScore: loadHighScore(),
  secondsLeft: GAME_DURATION,
  timerId: null,
  nextQuestionId: null,
  currentQuestion: null,
  isRunning: false,
  isCheckingAnswer: false
};

function loadHighScore() {
  try {
    const saved = Number(localStorage.getItem(HIGH_SCORE_KEY));
    return Number.isFinite(saved) && saved > 0 ? saved : 0;
  } catch (error) {
    return 0;
  }
}

function saveHighScore(score) {
  try {
    localStorage.setItem(HIGH_SCORE_KEY, String(score));
  } catch (error) {
    // The game still works when browser storage is unavailable.
  }
}

function showScreen(screen) {
  elements.home.hidden = screen !== 'home';
  elements.game.hidden = screen !== 'game';
  elements.result.hidden = screen !== 'result';
}

function updateBestScore() {
  elements.bestScore.textContent = String(state.highScore);
}

function chooseLevel(level) {
  state.level = level;
  for (const button of elements.levelButtons) {
    const selected = button.dataset.level === level;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
}

function randomInteger(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function makeQuestion(text, answer) {
  return { text, answer };
}

function generateEasyQuestion() {
  const first = randomInteger(5, 50);
  const second = randomInteger(2, 40);

  if (Math.random() < 0.5) {
    return makeQuestion(`${first} + ${second}`, first + second);
  }

  const larger = Math.max(first, second);
  const smaller = Math.min(first, second);
  return makeQuestion(`${larger} − ${smaller}`, larger - smaller);
}

function generateMediumQuestion() {
  if (Math.random() < 0.5) {
    const first = randomInteger(2, 12);
    const second = randomInteger(2, 12);
    return makeQuestion(`${first} × ${second}`, first * second);
  }

  // Build division questions with whole-number answers.
  const divisor = randomInteger(2, 12);
  const quotient = randomInteger(2, 12);
  return makeQuestion(`${divisor * quotient} ÷ ${divisor}`, quotient);
}

function generateHardQuestion() {
  const questionType = randomInteger(1, 3);

  if (questionType === 1) {
    const number = randomInteger(3, 20);
    return makeQuestion(`${number}²`, number * number);
  }

  if (questionType === 2) {
    const percentage = [10, 20, 25, 50][randomInteger(0, 3)];
    const amount = randomInteger(2, 20) * 20;
    return makeQuestion(`${percentage}% of ${amount}`, (percentage / 100) * amount);
  }

  // Mixed calculations use brackets or standard operator precedence.
  const first = randomInteger(3, 20);
  const second = randomInteger(2, 9);
  const third = randomInteger(2, 9);

  if (Math.random() < 0.5) {
    return makeQuestion(`${first} + ${second} × ${third}`, first + second * third);
  }

  return makeQuestion(`(${first} + ${second}) × ${third}`, (first + second) * third);
}

function generateQuestion() {
  switch (state.level) {
    case 'medium':
      return generateMediumQuestion();
    case 'hard':
      return generateHardQuestion();
    case 'easy':
    default:
      return generateEasyQuestion();
  }
}

function displayQuestion() {
  state.currentQuestion = generateQuestion();
  elements.question.textContent = state.currentQuestion.text;
  elements.answerInput.value = '';
  elements.answerInput.focus({ preventScroll: true });
}

function updateTimerDisplay() {
  elements.timerValue.textContent = String(state.secondsLeft);
  elements.timerBar.style.width = `${(state.secondsLeft / GAME_DURATION) * 100}%`;
  const isLow = state.secondsLeft <= 10;
  elements.timerCard.classList.toggle('warning', isLow);
  elements.timerBar.classList.toggle('warning', isLow);
}

function stopTimer() {
  if (state.timerId !== null) {
    window.clearInterval(state.timerId);
    state.timerId = null;
  }
}

function startTimer() {
  const endTime = Date.now() + GAME_DURATION * 1000;
  state.timerId = window.setInterval(() => {
    const millisecondsLeft = Math.max(0, endTime - Date.now());
    state.secondsLeft = Math.ceil(millisecondsLeft / 1000);
    updateTimerDisplay();

    if (millisecondsLeft <= 0) {
      finishGame();
    }
  }, 100);
}

function startGame() {
  stopTimer();
  if (state.nextQuestionId !== null) {
    window.clearTimeout(state.nextQuestionId);
    state.nextQuestionId = null;
  }

  state.score = 0;
  state.secondsLeft = GAME_DURATION;
  state.isRunning = true;
  state.isCheckingAnswer = false;
  elements.scoreValue.textContent = '0';
  elements.levelLabel.textContent = `${state.level.toUpperCase()} LEVEL`;
  elements.feedback.textContent = 'Enter your answer and press Submit.';
  elements.feedback.className = 'feedback';
  elements.submitButton.disabled = false;
  updateTimerDisplay();
  showScreen('game');
  displayQuestion();
  startTimer();
}

function submitAnswer(event) {
  event.preventDefault();
  if (!state.isRunning || state.isCheckingAnswer) return;

  const rawAnswer = elements.answerInput.value.trim();
  if (rawAnswer === '') {
    elements.feedback.textContent = 'Please enter an answer first.';
    elements.feedback.className = 'feedback incorrect';
    elements.answerInput.focus();
    return;
  }

  const submittedAnswer = Number(rawAnswer);
  if (!Number.isFinite(submittedAnswer)) {
    elements.feedback.textContent = 'Please enter a valid number.';
    elements.feedback.className = 'feedback incorrect';
    elements.answerInput.select();
    return;
  }

  state.isCheckingAnswer = true;
  elements.submitButton.disabled = true;

  if (submittedAnswer === state.currentQuestion.answer) {
    state.score += 1;
    elements.scoreValue.textContent = String(state.score);
    elements.feedback.textContent = 'Correct!';
    elements.feedback.className = 'feedback correct';
  } else {
    elements.feedback.textContent = 'Not quite. Keep going!';
    elements.feedback.className = 'feedback incorrect';
  }

  state.nextQuestionId = window.setTimeout(() => {
    state.nextQuestionId = null;
    state.isCheckingAnswer = false;
    if (state.isRunning) {
      elements.submitButton.disabled = false;
      displayQuestion();
    }
  }, 350);
}

function finishGame(timeExpired = false) {
  if (!state.isRunning) return;

  state.isRunning = false;
  state.isCheckingAnswer = false;
  stopTimer();
  if (state.nextQuestionId !== null) {
    window.clearTimeout(state.nextQuestionId);
    state.nextQuestionId = null;
  }

  const isNewBest = state.score > state.highScore;
  if (isNewBest) {
    state.highScore = state.score;
    saveHighScore(state.highScore);
  }

  updateBestScore();
  elements.finalScore.textContent = String(state.score);
  elements.resultCopy.textContent = timeExpired
    ? 'Your 60-second challenge is over.'
    : 'You ended this challenge early.';
  elements.newBest.hidden = !isNewBest;
  showScreen('result');
}

function returnHome() {
  stopTimer();
  if (state.nextQuestionId !== null) {
    window.clearTimeout(state.nextQuestionId);
    state.nextQuestionId = null;
  }
  state.isRunning = false;
  state.isCheckingAnswer = false;
  showScreen('home');
}

// Event listeners
for (const button of elements.levelButtons) {
  button.addEventListener('click', () => chooseLevel(button.dataset.level));
}

elements.startButton.addEventListener('click', startGame);
elements.answerForm.addEventListener('submit', submitAnswer);
elements.quitButton.addEventListener('click', () => finishGame(false));
elements.playAgainButton.addEventListener('click', startGame);
elements.changeLevelButton.addEventListener('click', returnHome);

// Initialize the saved high score and default difficulty.
chooseLevel('easy');
updateBestScore();
showScreen('home');
