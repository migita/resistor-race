(() => {
  'use strict';

  // --- Data ---
  const DIGITS = [
    { color: 'Black',  value: 0 },
    { color: 'Brown',  value: 1 },
    { color: 'Red',    value: 2 },
    { color: 'Orange', value: 3 },
    { color: 'Yellow', value: 4 },
    { color: 'Green',  value: 5 },
    { color: 'Blue',   value: 6 },
    { color: 'Violet', value: 7 },
    { color: 'Grey',   value: 8 },
    { color: 'White',  value: 9 },
  ];

  const MULTIPLIERS = [
    { color: 'Black',  value: 1,     label: '×1' },
    { color: 'Brown',  value: 10,    label: '×10' },
    { color: 'Red',    value: 100,   label: '×100' },
    { color: 'Orange', value: 1000,  label: '×1,000' },
    { color: 'Yellow', value: 10000, label: '×10,000' },
  ];

  // Visual swatches (approx.)
  const COLOR_HEX = {
    Black:  '#111111',
    Brown:  '#7B4A12',
    Red:    '#D32F2F',
    Orange: '#F57C00',
    Yellow: '#FBC02D',
    Green:  '#2E7D32',
    Blue:   '#1976D2',
    Violet: '#7B1FA2',
    Grey:   '#757575',
    White:  '#F5F5F5',
  };

  const TYPE = {
    N2C_DIGIT: 'N2C_DIGIT',
    N2C_MULT:  'N2C_MULT',
    C2N_DIGIT: 'C2N_DIGIT',
    C2N_MULT:  'C2N_MULT',
  };

  const TYPE_LABEL = {
    [TYPE.N2C_DIGIT]: 'N→C D',
    [TYPE.N2C_MULT]:  'N→C M',
    [TYPE.C2N_DIGIT]: 'C→N D',
    [TYPE.C2N_MULT]:  'C→N M',
  };

  const TYPES_CYCLE = [TYPE.N2C_DIGIT, TYPE.N2C_MULT, TYPE.C2N_DIGIT, TYPE.C2N_MULT];

  const TOTAL_CELLS = 30;
  const BOMB_COUNT = 8;
  const BOMB_START_INDEX = TOTAL_CELLS - BOMB_COUNT; // 0-based, inclusive

  // --- Utilities ---
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function pickNExcluding(pool, n, excludeValue) {
    const filtered = pool.filter(v => v !== excludeValue);
    shuffle(filtered);
    return filtered.slice(0, n);
  }

  function formatCellNum(pos0) {
    return String(pos0 + 1);
  }

  // --- Decks (simple reshuffle-on-empty) ---
  function makeDeck(items) {
    return {
      base: items.slice(),
      pile: shuffle(items.slice()),
      draw() {
        if (this.pile.length === 0) this.pile = shuffle(this.base.slice());
        return this.pile.pop();
      },
    };
  }

  const decks = {
    digitNumber: makeDeck(DIGITS.map(d => ({ kind: 'digit', value: d.value, label: String(d.value) }))),
    multNumber:  makeDeck(MULTIPLIERS.map(m => ({ kind: 'mult', value: m.value, label: m.label }))),
    digitColor:  makeDeck(DIGITS.map(d => ({ kind: 'digit', color: d.color, value: d.value }))),
    multColor:   makeDeck(MULTIPLIERS.map(m => ({ kind: 'mult', color: m.color, value: m.value, label: m.label }))),
  };

  const maps = {
    digitToColor: new Map(DIGITS.map(d => [d.value, d.color])),
    colorToDigit: new Map(DIGITS.map(d => [d.color, d.value])),
    multToColor:  new Map(MULTIPLIERS.map(m => [m.label, m.color])),
    colorToMult:  new Map(MULTIPLIERS.map(m => [m.color, m.label])),
  };

  // --- DOM ---
  const elBoard = document.getElementById('board');
  const elRollBtn = document.getElementById('rollBtn');
  const elRestartBtn = document.getElementById('restartBtn');
  const elDiceVal = document.getElementById('diceVal');
  const elPosVal = document.getElementById('posVal');
  const elPosMax = document.getElementById('posMax');
  const elStatTurns = document.getElementById('statTurns');
  const elStatCorrect = document.getElementById('statCorrect');
  const elStatWrong = document.getElementById('statWrong');

  const modal = document.getElementById('modal');
  const qTitle = document.getElementById('qTitle');
  const qSub = document.getElementById('qSub');
  const qText = document.getElementById('qText');
  const drawCard = document.getElementById('drawCard');
  const optionsEl = document.getElementById('options');
  const feedbackEl = document.getElementById('feedback');
  const continueBtn = document.getElementById('continueBtn');
  const closeModalBtn = document.getElementById('closeModal');

  const cheatDigits = document.getElementById('cheatDigits');
  const cheatMult = document.getElementById('cheatMult');

  // --- Game state ---
  const state = {
    position: 0, // 0..TOTAL_CELLS-1
    turns: 0,
    correct: 0,
    wrong: 0,
    awaitingAnswer: false,
    lastLandingPos: null,
    lastQuestion: null,
    finished: false,
    mustAnswerAgain: false, // true if player answered wrong and must answer for new cell
  };

  // --- Board generation ---
  function cellTypeForPosition(pos0) {
    const cellNum = pos0 + 1;
    return TYPES_CYCLE[(cellNum - 1) % TYPES_CYCLE.length];
  }

  function isBomb(pos0) {
    return pos0 >= BOMB_START_INDEX;
  }

  function renderBoard() {
    elBoard.innerHTML = '';

    // Snaking 3 rows x 10 for wide screens.
    // For narrow screens CSS switches to 6 columns; layout becomes a simple grid (still playable).
    const rows = 3;
    const cols = 10;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const isReverse = (r % 2 === 1);
        const cellNum1 = r * cols + (isReverse ? (cols - 1 - c) : c) + 1; // 1..30
        const pos0 = cellNum1 - 1;

        const t = cellTypeForPosition(pos0);
        const bomb = isBomb(pos0);

        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.dataset.pos = String(pos0);

        if (bomb) cell.classList.add('bombzone');
        if (pos0 === TOTAL_CELLS - 1) cell.classList.add('finish');

        const num = document.createElement('div');
        num.className = 'num';
        num.textContent = String(cellNum1);

        const type = document.createElement('div');
        type.className = 'type';
        type.textContent = TYPE_LABEL[t];

        cell.appendChild(num);
        cell.appendChild(type);

        if (bomb) {
          const b = document.createElement('div');
          b.className = 'bomb';
          b.textContent = '💣';
          cell.appendChild(b);
        }

        elBoard.appendChild(cell);
      }
    }

    updateCurrentCellHighlight();
  }

  function updateCurrentCellHighlight() {
    const nodes = elBoard.querySelectorAll('.cell');
    nodes.forEach(n => {
      n.classList.toggle('current', Number(n.dataset.pos) === state.position);
    });
  }

  // --- Cheatsheet ---
  function renderCheatsheet() {
    cheatDigits.innerHTML = '';
    cheatMult.innerHTML = '';

    for (const d of DIGITS) {
      const li = document.createElement('li');
      li.textContent = `${d.color} = ${d.value}`;
      cheatDigits.appendChild(li);
    }

    for (const m of MULTIPLIERS) {
      const li = document.createElement('li');
      li.textContent = `${m.color} = ${m.label}`;
      cheatMult.appendChild(li);
    }
  }

  // --- Modal helpers ---
  function openModal() {
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  }

  function setFeedback(text, kind) {
    feedbackEl.textContent = text;
    feedbackEl.classList.remove('ok', 'bad');
    if (kind) feedbackEl.classList.add(kind);
  }

  function makeSwatch(colorName) {
    const sw = document.createElement('span');
    sw.className = 'sw';
    sw.style.background = COLOR_HEX[colorName] || '#888';
    // White needs a visible border
    if (colorName === 'White') sw.style.borderColor = 'rgba(0,0,0,.35)';
    return sw;
  }

  function renderDrawCard(card, context) {
    // context: { from: 'Number Stack' | 'Color Stack', category: 'Digit' | 'Multiplier' }
    drawCard.innerHTML = '';

    const left = document.createElement('div');
    left.style.display = 'grid';
    left.style.gap = '2px';

    const big = document.createElement('div');
    big.className = 'card-big';

    const label = document.createElement('div');
    label.className = 'card-label';
    label.textContent = `${context.from} • ${context.category}`;

    if (card.kind === 'digit') {
      if (typeof card.value === 'number' && card.color) {
        // Color card (digit)
        const sw = document.createElement('span');
        sw.className = 'card-swatch';
        sw.style.background = COLOR_HEX[card.color] || '#888';
        if (card.color === 'White') sw.style.borderColor = 'rgba(0,0,0,.35)';
        drawCard.appendChild(sw);
        big.textContent = card.color;
      } else {
        // Number card (digit)
        big.textContent = card.label;
      }
    } else {
      // multiplier
      if (card.color) {
        const sw = document.createElement('span');
        sw.className = 'card-swatch';
        sw.style.background = COLOR_HEX[card.color] || '#888';
        if (card.color === 'White') sw.style.borderColor = 'rgba(0,0,0,.35)';
        drawCard.appendChild(sw);
        big.textContent = card.color;
      } else {
        big.textContent = card.label;
      }
    }

    left.appendChild(big);
    left.appendChild(label);

    if (drawCard.children.length === 0) {
      // Number card: add placeholder swatch area for consistent spacing
      const pad = document.createElement('div');
      pad.style.width = '34px';
      pad.style.height = '34px';
      drawCard.appendChild(pad);
    }

    drawCard.appendChild(left);
  }

  // --- Questions ---
  function buildQuestionForCell(pos0) {
    const type = cellTypeForPosition(pos0);
    const bomb = isBomb(pos0);

    // Each question object:
    // { type, bomb, prompt, options: [{text, value, swatchColor?}], correctValue, explain, cardContext, card }

    if (type === TYPE.N2C_DIGIT) {
      const card = decks.digitNumber.draw();
      const correctColor = maps.digitToColor.get(card.value);

      const allColors = DIGITS.map(d => d.color);
      const wrong = pickNExcluding(allColors, 3, correctColor);
      const opts = shuffle([correctColor, ...wrong]).map(c => ({ text: c, value: c, swatchColor: c }));

      return {
        type,
        bomb,
        card,
        cardContext: { from: 'Number Stack', category: 'Digit' },
        prompt: `What color is digit ${card.label}?`,
        options: opts,
        correctValue: correctColor,
        explain: `${card.label} → ${correctColor}`,
      };
    }

    if (type === TYPE.N2C_MULT) {
      const card = decks.multNumber.draw();
      const correctColor = MULTIPLIERS.find(m => m.label === card.label)?.color;

      const allColors = MULTIPLIERS.map(m => m.color);
      const wrong = pickNExcluding(allColors, Math.min(3, allColors.length - 1), correctColor);
      const opts = shuffle([correctColor, ...wrong]).slice(0, 4).map(c => ({ text: c, value: c, swatchColor: c }));

      return {
        type,
        bomb,
        card,
        cardContext: { from: 'Number Stack', category: 'Multiplier' },
        prompt: `What color is multiplier ${card.label}?`,
        options: opts,
        correctValue: correctColor,
        explain: `${card.label} → ${correctColor}`,
      };
    }

    if (type === TYPE.C2N_DIGIT) {
      const card = decks.digitColor.draw();
      const correctDigit = maps.colorToDigit.get(card.color);

      const allDigits = DIGITS.map(d => String(d.value));
      const wrong = pickNExcluding(allDigits, 3, String(correctDigit));
      const opts = shuffle([String(correctDigit), ...wrong]).map(v => ({ text: v, value: v }));

      return {
        type,
        bomb,
        card,
        cardContext: { from: 'Color Stack', category: 'Digit' },
        prompt: `What digit is the color ${card.color}?`,
        options: opts,
        correctValue: String(correctDigit),
        explain: `${card.color} → ${correctDigit}`,
      };
    }

    // TYPE.C2N_MULT
    const card = decks.multColor.draw();
    const correctMult = maps.colorToMult.get(card.color);

    const allMult = MULTIPLIERS.map(m => m.label);
    const wrong = pickNExcluding(allMult, Math.min(3, allMult.length - 1), correctMult);
    const opts = shuffle([correctMult, ...wrong]).slice(0, 4).map(v => ({ text: v, value: v }));

    return {
      type,
      bomb,
      card,
      cardContext: { from: 'Color Stack', category: 'Multiplier' },
      prompt: `What multiplier is the color ${card.color}?`,
      options: opts,
      correctValue: correctMult,
      explain: `${card.color} → ${correctMult}`,
    };
  }

  function showQuestion(q, landingPos0) {
    state.awaitingAnswer = true;
    state.lastLandingPos = landingPos0;
    state.lastQuestion = q;

    qTitle.textContent = `Cell ${formatCellNum(landingPos0)} • ${TYPE_LABEL[q.type]}`;
    qSub.textContent = q.bomb
      ? 'Bomb cell: wrong answer = back to start'
      : 'Normal cell: wrong answer = go back 3';

    renderDrawCard(q.card, q.cardContext);

    qText.textContent = q.prompt;

    optionsEl.innerHTML = '';
    setFeedback('', null);
    continueBtn.disabled = true;

    for (const opt of q.options) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'opt';
      btn.dataset.value = String(opt.value);

      if (opt.swatchColor) {
        btn.appendChild(makeSwatch(opt.swatchColor));
      }

      const span = document.createElement('span');
      span.textContent = opt.text;
      btn.appendChild(span);

      btn.addEventListener('click', () => onAnswer(opt.value));
      optionsEl.appendChild(btn);
    }

    openModal();
  }

  function onAnswer(selected) {
    if (!state.awaitingAnswer || !state.lastQuestion) return;

    // Prevent double-taps
    const q = state.lastQuestion;
    state.awaitingAnswer = false;

    const selectedStr = String(selected);
    const correctStr = String(q.correctValue);
    const isCorrect = selectedStr === correctStr;

    // Disable option buttons
    [...optionsEl.querySelectorAll('button')].forEach(b => b.disabled = true);

    if (isCorrect) {
      state.correct += 1;
      state.mustAnswerAgain = false;

      if (state.lastLandingPos === TOTAL_CELLS - 1) {
        state.finished = true;
        elRollBtn.disabled = true;
        setFeedback(`You finished! ${q.explain}`, 'ok');
      } else {
        setFeedback(`Correct. ${q.explain}`, 'ok');
      }

      updateHUD();
    } else {
      state.wrong += 1;
      state.mustAnswerAgain = true;

      if (q.bomb) {
        state.position = 0;
        setFeedback(`Wrong. ${q.explain}. Bomb! Back to start. Answer the question for cell 1.`, 'bad');
      } else {
        const backTo = Math.max((state.position) - 3, 0);
        state.position = backTo;
        setFeedback(`Wrong. ${q.explain}. Go back 3 to cell ${formatCellNum(backTo)}. Answer again!`, 'bad');
      }

      updateCurrentCellHighlight();
      updateHUD();
    }

    continueBtn.disabled = false;
  }

  // --- Game loop ---
  function rollDice() {
    if (state.awaitingAnswer || state.finished) return;

    const roll = Math.floor(Math.random() * 6) + 1;
    elDiceVal.textContent = String(roll);

    state.turns += 1;

    const landing = Math.min(state.position + roll, TOTAL_CELLS - 1);
    state.position = landing;

    updateCurrentCellHighlight();
    updateHUD();

    const q = buildQuestionForCell(landing);
    showQuestion(q, landing);
  }

  function restart() {
    state.position = 0;
    state.turns = 0;
    state.correct = 0;
    state.wrong = 0;
    state.awaitingAnswer = false;
    state.lastLandingPos = null;
    state.lastQuestion = null;
    state.finished = false;
    state.mustAnswerAgain = false;

    elDiceVal.textContent = '–';
    elRollBtn.disabled = false;

    updateCurrentCellHighlight();
    updateHUD();
    closeModal();
  }

  function updateHUD() {
    elPosVal.textContent = String(state.position + 1);
    elPosMax.textContent = String(TOTAL_CELLS);
    elStatTurns.textContent = String(state.turns);
    elStatCorrect.textContent = String(state.correct);
    elStatWrong.textContent = String(state.wrong);
  }

  // --- Events ---
  elRollBtn.addEventListener('click', rollDice);
  elRestartBtn.addEventListener('click', restart);

  continueBtn.addEventListener('click', () => {
    if (state.mustAnswerAgain) {
      // Player answered wrong, show new question for the cell they moved back to
      const q = buildQuestionForCell(state.position);
      showQuestion(q, state.position);
    } else {
      closeModal();
      // After closing, if the player finished, show a gentle hint in the dice area.
      if (state.finished) {
        elDiceVal.textContent = '🏁';
      }
    }
  });

  closeModalBtn.addEventListener('click', () => {
    // Don't allow closing before answering or if must answer again
    if (state.awaitingAnswer || state.mustAnswerAgain) return;
    closeModal();
  });

  modal.addEventListener('click', (e) => {
    // Click outside card closes only after correct answer
    if (e.target === modal && !state.awaitingAnswer && !state.mustAnswerAgain) closeModal();
  });

  // Keyboard: Escape closes only after correct answer
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !state.awaitingAnswer && !state.mustAnswerAgain) closeModal();
  });

  // --- Init ---
  function init() {
    elPosMax.textContent = String(TOTAL_CELLS);
    renderBoard();
    renderCheatsheet();
    updateHUD();
  }

  init();
})();
