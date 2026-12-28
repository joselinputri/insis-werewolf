/**
 * Werewolf Game — Frontend Application Logic
 * Handles Socket.io communication, game state, UI updates
 */

// ─────────────────────────────────────────────
// Socket + Player State
// ─────────────────────────────────────────────
const socket = io();

const playerState = {
  id: null,
  name: null,
  role: null,
  isHost: false,
  isAlive: true,
  hasVoted: false,
  hasKillVoted: false,
  chatOpen: false,
};

const gameSnapshot = {
  phase: 'LOBBY',
  players: [],
  dayCount: 0,
  winner: '',
};

// ─────────────────────────────────────────────
// Page Detection
// ─────────────────────────────────────────────
const isLandingPage = document.getElementById('join-section') !== null;
const isGamePage    = document.getElementById('game-player-list') !== null;

// ─────────────────────────────────────────────
// LANDING PAGE LOGIC
// ─────────────────────────────────────────────
if (isLandingPage) {

  // First, add the unified logo to the landing page explicitly
  const logoBox = document.getElementById('main-logo-box');
  if (logoBox) {
    logoBox.innerHTML = Icons.werewolf(110, true);
  }

  // Auto-load from session if returning
  const savedId   = sessionStorage.getItem('playerId');
  const savedName = sessionStorage.getItem('playerName');
  const savedRole = sessionStorage.getItem('playerRole');
  const savedHost = sessionStorage.getItem('isHost') === 'true';

  if (savedId && savedName) {
    playerState.id     = savedId;
    playerState.name   = savedName;
    playerState.role   = savedRole;
    playerState.isHost = savedHost;
    showLobby();
    subscribeToLobbyUpdates();
  }

  // Enter key support
  document.getElementById('player-name').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleJoin();
  });

  function handleJoin() {
    const nameInput = document.getElementById('player-name');
    const name = nameInput.value.trim();

    if (!name) {
      showLandingError('Enter your name before joining, traveler.');
      nameInput.classList.add('shake');
      setTimeout(() => nameInput.classList.remove('shake'), 400);
      return;
    }

    hideError();
    showConnecting(true);

    socket.emit('join_game', { name }, (res) => {
      showConnecting(false);
      if (!res.success) {
        showLandingError(res.error);
        return;
      }

      // Save state
      playerState.id     = res.data.player_id;
      playerState.name   = res.data.player_name;
      playerState.isHost = res.data.is_host;

      sessionStorage.setItem('playerId', playerState.id);
      sessionStorage.setItem('playerName', playerState.name);
      sessionStorage.setItem('isHost', playerState.isHost);

      showLobby();
      subscribeToLobbyUpdates();
    });
  }

  window.handleJoin = handleJoin;

  function showLobby() {
    document.getElementById('join-section').style.display  = 'none';
    document.getElementById('lobby-section').style.display = 'block';

    if (playerState.isHost) {
      document.getElementById('host-notice').style.display   = 'flex';
      document.getElementById('start-btn').style.display     = 'block';
      document.getElementById('waiting-text').style.display  = 'none';
    }

    // Load current state
    socket.emit('get_state', { player_id: playerState.id }, (res) => {
      if (res.success) renderRoster(res.data.players);
    });
  }

  function subscribeToLobbyUpdates() {
    socket.emit('subscribe_phase', {});

    socket.on('phase_update', (event) => {
      renderRoster(event.players);

      // If game has started, go to game page
      if (event.phase === 'NIGHT' || event.phase === 'DAY' || event.phase === 'GAME_OVER') {
        window.location.href = '/game';
      }
    });
  }

  function renderRoster(players) {
    const roster = document.getElementById('player-roster');
    const countEl = document.getElementById('player-count');

    if (!players || !Array.isArray(players)) return;

    countEl.textContent = `${players.length} Soul${players.length !== 1 ? 's' : ''}`;

    roster.innerHTML = players.map(p => `
      <div class="roster-player">
        <div class="roster-player-dot"></div>
        <span class="roster-player-name">${escHtml(p.name)}</span>
        ${p.is_host ? '<span class="roster-host-tag">Host</span>' : ''}
      </div>
    `).join('');
  }

  function handleStart() {
    const btn = document.getElementById('start-btn');
    btn.disabled = true;
    btn.querySelector('.btn-text').textContent = 'Beginning the ritual...';

    socket.emit('start_game', { player_id: playerState.id }, (res) => {
      if (!res.success) {
        showLandingError(res.error);
        btn.disabled = false;
        btn.querySelector('.btn-text').textContent = 'Begin the Ritual';
      }
      // success → phase_update event fires → redirect happens there
    });
  }

  window.handleStart = handleStart;

  function showLandingError(msg) {
    const box = document.getElementById('error-box');
    document.getElementById('error-text').textContent = msg;
    box.style.display = 'flex';
  }

  function hideError() {
    document.getElementById('error-box').style.display = 'none';
  }

  function showConnecting(show) {
    document.getElementById('connecting').style.display = show ? 'flex' : 'none';
    document.getElementById('join-btn').disabled = show;
  }
}

// ─────────────────────────────────────────────
// GAME PAGE LOGIC
// ─────────────────────────────────────────────
if (isGamePage) {

  // Restore from session storage
  playerState.id     = sessionStorage.getItem('playerId');
  playerState.name   = sessionStorage.getItem('playerName');
  playerState.role   = sessionStorage.getItem('playerRole');
  playerState.isHost = sessionStorage.getItem('isHost') === 'true';
  playerState.isAlive = true;

  if (!playerState.id) {
    window.location.href = '/';
  }

  // ── Init ────────────────────────────────────
  function initGame() {
    // Update HUD with player info
    document.getElementById('self-name').textContent = playerState.name || '—';

    // Subscribe to all streams
    socket.emit('subscribe_phase', {});
    socket.emit('subscribe_narrator', {});
    socket.emit('open_chat', { player_id: playerState.id });
    playerState.chatOpen = true;

    // Get initial state
    socket.emit('get_state', { player_id: playerState.id }, (res) => {
      if (res.success) {
        applyGameState(res.data);
        // Get role after state loaded
        revealRole();
      }
    });
  }

  function revealRole() {
    socket.emit('get_role', { player_id: playerState.id }, (res) => {
      if (!res.success) return;
      playerState.role = res.data.role;
      sessionStorage.setItem('playerRole', playerState.role);
      showRoleModal(playerState.role, res.data.flavor_text);
      updateSelfRoleHUD();
    });
  }

  // ── Phase Events ─────────────────────────────
  socket.on('phase_update', (event) => {
    gameSnapshot.phase    = event.phase;
    gameSnapshot.players  = event.players;
    gameSnapshot.dayCount = event.day_count;
    gameSnapshot.winner   = event.winner;

    updatePhaseUI(event.phase, event.day_count);
    updatePlayerList(event.players);
    updateNarrator(event.narrator_text);

    if (event.eliminated_player_id) {
      highlightEliminated(event.eliminated_player_id);
    }
    
    if (event.shielded_player_id) {
      highlightShielded(event.shielded_player_id);
    }

    if (event.duration_seconds > 0) {
      startTimer(event.duration_seconds);
    } else {
      stopTimer();
    }

    if (event.phase === 'NIGHT') {
      showNightUI();
    } else if (event.phase === 'DAY') {
      showDayUI(event.players);
    } else if (event.phase === 'GAME_OVER') {
      showGameOver(event);
    }

    // Reset vote flags on new phase
    playerState.hasVoted     = false;
    playerState.hasKillVoted = false;
  });

  // ── Narrator Events ───────────────────────────
  socket.on('narrator_event', (event) => {
    updateNarrator(event.text);
    appendChronicle('Narrator', event.text, 'narrator-entry');
  });

  // ── Chat Events ───────────────────────────────
  socket.on('chat_message', (message) => {
    appendChatMessage(message);
  });

  // ── gRPC Errors ───────────────────────────────
  socket.on('grpc_error', (data) => {
    showToastError(data.error);
  });

  // ── Timer Logic ───────────────────────────────
  let countdownInterval = null;

  function startTimer(seconds) {
    if (countdownInterval) clearInterval(countdownInterval);
    const timerEl = document.getElementById('phase-timer');
    if (!timerEl) return;

    if (seconds <= 0) {
      timerEl.textContent = '';
      return;
    }

    let remaining = seconds;
    const updateDisplay = () => {
      if (remaining <= 0) {
        timerEl.textContent = '0:00';
        clearInterval(countdownInterval);
        return;
      }
      const min = Math.floor(remaining / 60);
      const sec = remaining % 60;
      timerEl.textContent = `⏱ ${min}:${sec.toString().padStart(2, '0')}`;
      remaining--;
    };

    updateDisplay();
    countdownInterval = setInterval(updateDisplay, 1000);
  }

  function stopTimer() {
    if (countdownInterval) clearInterval(countdownInterval);
    const timerEl = document.getElementById('phase-timer');
    if (timerEl) timerEl.textContent = '';
  }

  // ── Phase UI Logic ────────────────────────────
  function updatePhaseUI(phase, dayCount) {
    const badge    = document.getElementById('phase-badge');
    const phaseIcon = document.getElementById('phase-icon');
    const phaseLabel = document.getElementById('phase-label');
    const dayCountEl = document.getElementById('day-count');
    const phaseIconLarge = document.getElementById('phase-icon-large');
    const phaseTitle = document.getElementById('phase-title');
    const phaseOverlay = document.getElementById('phase-overlay');

    badge.className = 'phase-badge';

    if (phase === 'NIGHT') {
      badge.classList.add('night');
      phaseLabel.textContent = 'Night';
      dayCountEl.textContent = dayCount > 0 ? `Night ${dayCount}` : '';
      phaseIcon.innerHTML = Icons.moon(20);
      phaseIconLarge.innerHTML = Icons.moon(140, true);
      phaseTitle.textContent = 'THE NIGHT FALLS';
      phaseTitle.style.color = '#4060ff';
      phaseOverlay.className = 'phase-overlay night';
      playHowl();
      stopHeartbeat();
    } else if (phase === 'DAY') {
      badge.classList.add('day');
      phaseLabel.textContent = 'Day';
      dayCountEl.textContent = dayCount > 0 ? `Day ${dayCount}` : '';
      phaseIcon.innerHTML = Icons.sun(20);
      phaseIconLarge.innerHTML = Icons.sun(140, true);
      phaseTitle.textContent = 'THE VILLAGE AWAKENS';
      phaseTitle.style.color = '#ffaa00';
      phaseOverlay.className = 'phase-overlay day';
      playHeartbeat();
    } else if (phase === 'GAME_OVER') {
      phaseLabel.textContent = 'Game Over';
      dayCountEl.textContent = '';
      phaseOverlay.className = 'phase-overlay';
    } else {
      phaseLabel.textContent = 'Gathering';
      phaseIcon.innerHTML = '';
      phaseOverlay.className = 'phase-overlay';
    }
  }

  function showNightUI() {
    // Hide day vote panel
    document.getElementById('vote-panel').style.display = 'none';

    document.getElementById('wolf-panel').style.display = 'none';
    document.getElementById('seer-panel').style.display = 'none';
    document.getElementById('doctor-panel').style.display = 'none';
    document.getElementById('villager-night-panel').style.display = 'none';

    if (!playerState.isAlive) {
      // Dead players see nothing
    } else if (playerState.role === 'WEREWOLF') {
      buildWolfTargets();
      document.getElementById('wolf-panel').style.display = 'block';
    } else if (playerState.role === 'SEER') {
      buildSeerTargets();
      document.getElementById('seer-panel').style.display = 'block';
    } else if (playerState.role === 'DOCTOR') {
      buildDoctorTargets();
      document.getElementById('doctor-panel').style.display = 'block';
    } else {
      document.getElementById('villager-night-panel').style.display = 'block';
    }

    // Update chat channel indicator
    const channel = playerState.role === 'WEREWOLF' && playerState.isAlive ? 'WEREWOLF' : 'PUBLIC';
    updateChatChannel(channel);
  }

  function showDayUI(players) {
    document.getElementById('wolf-panel').style.display = 'none';
    document.getElementById('seer-panel').style.display = 'none';
    document.getElementById('doctor-panel').style.display = 'none';
    document.getElementById('villager-night-panel').style.display = 'none';

    if (playerState.isAlive) {
      buildDayVoteTargets(players);
      document.getElementById('vote-panel').style.display = 'block';
    }

    updateChatChannel('PUBLIC');
  }

  // ── Player List ───────────────────────────────
  function updatePlayerList(players) {
    const list = document.getElementById('game-player-list');
    const aliveCount = document.getElementById('alive-count');

    if (!players) return;

    const alive = players.filter(p => p.is_alive).length;
    aliveCount.textContent = `${alive} Alive`;

    list.innerHTML = players.map(p => {
      const isSelf = p.id === playerState.id;
      const isDead = !p.is_alive;

      // Determine what role icon to show
      let iconHtml;
      if (isDead) {
        iconHtml = Icons.skull(28);
      } else if (isSelf && playerState.role) {
        iconHtml = Icons.byRole(playerState.role, 28, { glowing: true });
      } else {
        iconHtml = Icons.villager(28); // hidden role for others
      }

      const roleLabel = isSelf && playerState.role
        ? playerState.role
        : (isDead && p.role ? p.role : '?');

      return `<div class="player-card ${isDead ? 'dead' : ''} ${isSelf ? 'is-self' : ''}" 
                   id="pc-${p.id}"
                   data-player-id="${p.id}"
                   title="${escHtml(p.name)}">
        <div class="player-card-icon">${iconHtml}</div>
        <div>
          <div class="player-card-name">${escHtml(p.name)}${isSelf ? ' (You)' : ''}</div>
          <div class="player-card-role">${roleLabel}</div>
        </div>
      </div>`;
    }).join('');

    // Update self alive status
    const selfPlayer = players.find(p => p.id === playerState.id);
    if (selfPlayer) playerState.isAlive = selfPlayer.is_alive;
  }

  // ── Vote Panels ───────────────────────────────
  function buildDayVoteTargets(players) {
    const container = document.getElementById('vote-targets');
    const status    = document.getElementById('vote-status');

    if (playerState.hasVoted) {
      status.textContent = 'Your vote has been cast.';
      container.innerHTML = '';
      return;
    }

    if (!playerState.isAlive) {
      status.textContent = 'You are dead. You cannot vote.';
      container.innerHTML = '';
      return;
    }

    const targets = players.filter(p => p.is_alive && p.id !== playerState.id);

    container.innerHTML = targets.map(p => `
      <button class="vote-target-btn" 
              data-player-id="${p.id}"
              onclick="submitLynchVote('${p.id}', '${escHtml(p.name)}')">
        ${escHtml(p.name)}
      </button>
    `).join('');

    status.textContent = `Choose wisely — ${targets.length} alive. Your vote is final.`;
  }

  function buildWolfTargets() {
    const container = document.getElementById('wolf-targets');
    const status    = document.getElementById('wolf-status');

    if (playerState.hasKillVoted) {
      status.textContent = 'Your kill vote has been submitted.';
      container.innerHTML = '';
      return;
    }

    const players = gameSnapshot.players || [];
    const targets = players.filter(p => p.is_alive && p.id !== playerState.id && p.role !== 'WEREWOLF');

    container.innerHTML = targets.map(p => `
      <button class="vote-target-btn"
              data-player-id="${p.id}"
              onclick="submitWolfKill('${p.id}', '${escHtml(p.name)}')">
        ${escHtml(p.name)}
      </button>
    `).join('');

    status.textContent = `Choose your prey for tonight.`;
  }

  function buildSeerTargets() {
    const container = document.getElementById('seer-targets');
    const status    = document.getElementById('seer-status');

    if (playerState.hasKillVoted) { // reusing the flag for simplicity
      status.textContent = 'Your vision is fading. Wait for daylight.';
      container.innerHTML = '';
      return;
    }

    const players = gameSnapshot.players || [];
    const targets = players.filter(p => p.is_alive && p.id !== playerState.id);

    container.innerHTML = targets.map(p => `
      <button class="vote-target-btn"
              data-player-id="${p.id}"
              onclick="submitSeerReveal('${p.id}', '${escHtml(p.name)}')">
        ${escHtml(p.name)}
      </button>
    `).join('');

    status.textContent = `Select a soul to reveal their true nature.`;
  }

  function buildDoctorTargets() {
    const container = document.getElementById('doctor-targets');
    const status    = document.getElementById('doctor-status');

    if (playerState.hasKillVoted) { // reusing the flag for simplicity
      status.textContent = 'You have already dispensed your medicine tonight.';
      container.innerHTML = '';
      return;
    }

    const players = gameSnapshot.players || [];
    // Doctor can protect anyone, including themselves!
    const targets = players.filter(p => p.is_alive);

    container.innerHTML = targets.map(p => `
      <button class="vote-target-btn"
              data-player-id="${p.id}"
              onclick="submitDoctorHeal('${p.id}', '${escHtml(p.name)}')">
        ${escHtml(p.name)}
      </button>
    `).join('');

    status.textContent = `Select a soul to protect from the wolves.`;
  }

  window.submitLynchVote = function(targetId, targetName) {
    if (playerState.hasVoted) {
      showToastError('Voting already submitted.');
      return;
    }
    if (!playerState.isAlive) {
      showToastError('You are dead. You cannot vote.');
      return;
    }

    socket.emit('submit_vote', {
      voter_id: playerState.id,
      target_id: targetId,
      vote_type: 'LYNCH',
    }, (res) => {
      if (res.success) {
        playerState.hasVoted = true;
        document.getElementById('vote-targets').innerHTML = '';
        document.getElementById('vote-status').textContent = `Vote cast for ${targetName}. Awaiting results...`;
        addSystemChat(`You voted to execute ${targetName}.`);
      } else {
        showToastError(res.error);
      }
    });
  };

  window.submitWolfKill = function(targetId, targetName) {
    if (playerState.hasKillVoted) {
      showToastError('You already chose your prey tonight.');
      return;
    }

    socket.emit('submit_vote', {
      voter_id: playerState.id,
      target_id: targetId,
      vote_type: 'WEREWOLF_KILL',
    }, (res) => {
      if (res.success) {
        playerState.hasKillVoted = true;
        document.getElementById('wolf-targets').innerHTML = '';
        document.getElementById('wolf-status').textContent = `Kill vote submitted for ${targetName}.`;
      } else {
        showToastError(res.error);
      }
    });
  };

  window.submitSeerReveal = function(targetId, targetName) {
    if (playerState.hasKillVoted) {
      showToastError('You already used your vision tonight.');
      return;
    }

    socket.emit('submit_vote', {
      voter_id: playerState.id,
      target_id: targetId,
      vote_type: 'SEER_REVEAL',
    }, (res) => {
      if (res.success) {
        playerState.hasKillVoted = true;
        document.getElementById('seer-targets').innerHTML = '';
        document.getElementById('seer-status').innerHTML = res.data.message;
        document.getElementById('seer-status').style.color = res.data.revealed_role === 'WEREWOLF' ? '#ff1e4d' : '#a080ff';
        appendChronicle('Vision', `You saw that ${targetName} is a ${res.data.revealed_role}.`, 'seer-entry');
      } else {
        showToastError(res.error);
      }
    });
  };

  window.submitDoctorHeal = function(targetId, targetName) {
    if (playerState.hasKillVoted) {
      showToastError('You already healed someone tonight.');
      return;
    }

    socket.emit('submit_vote', {
      voter_id: playerState.id,
      target_id: targetId,
      vote_type: 'DOCTOR_HEAL',
    }, (res) => {
      if (res.success) {
        playerState.hasKillVoted = true;
        document.getElementById('doctor-targets').innerHTML = '';
        document.getElementById('doctor-status').textContent = `You wait by ${targetName}'s side tonight.`;
        document.getElementById('doctor-status').style.color = '#40ffe0';
        appendChronicle('Action', `You chose to protect ${targetName}.`, 'doctor-entry');
      } else {
        showToastError(res.error);
      }
    });
  };

  // ── Chat ──────────────────────────────────────
  function appendChatMessage(msg, isSelf = false) {
    const container = document.getElementById('chat-messages');
    const isSystem  = msg.sender_id === 'system';
    const isDead    = msg.channel === 'DEAD' || !playerState.isAlive;
    
    // Mask identity in PUBLIC chat unless it is the system
    let displayRole = 'VILLAGER'; // Default mask
    if (isSystem) {
      displayRole = 'SYSTEM';
    } else if (msg.channel === 'WEREWOLF' || msg.channel === 'DEAD') {
      displayRole = msg.role;
    }
    
    // Convert to lowercase class name for CSS styling
    const cssRole = displayRole.toLowerCase();

    const time = new Date(Number(msg.timestamp) || Date.now()).toLocaleTimeString([], {
      hour: '2-digit', minute: '2-digit'
    });

    // Don't render optimistic messages again if server broadcasts them back
    if (!isSelf && msg.sender_id === playerState.id) return;

    const msgEl = document.createElement('div');
    msgEl.className = `chat-message ${isSystem ? 'system-msg' : ''} ${isDead ? 'dead-msg' : ''}`;

    msgEl.innerHTML = `
      <div class="chat-message-meta">
        <div class="chat-sender-icon">${Icons.byRole(displayRole, 14)}</div>
        <span class="chat-sender ${cssRole}">${isSystem ? 'The Narrator' : escHtml(msg.sender_name)}</span>
        <span class="chat-time">${time}</span>
      </div>
      <div class="chat-content">${escHtml(msg.content)}</div>
    `;

    container.appendChild(msgEl);
    container.scrollTop = container.scrollHeight;
  }

  function addSystemChat(text) {
    appendChatMessage({
      sender_id: 'system',
      sender_name: 'System',
      content: text,
      channel: 'PUBLIC',
      role: 'SYSTEM',
      timestamp: Date.now().toString(),
    });
  }

  function sendMessage() {
    const input = document.getElementById('chat-input');
    const content = input.value.trim();

    if (!content) return;
    if (!playerState.isAlive) {
      showToastError('You are dead. You cannot speak to the living.');
      return;
    }

    const channel = (playerState.role === 'WEREWOLF' && gameSnapshot.phase === 'NIGHT') ? 'WEREWOLF' : 'PUBLIC';

    const msgObj = {
      player_id: playerState.id,
      player_name: playerState.name,
      content,
      channel,
      role: playerState.role,
    };

    socket.emit('send_message', msgObj);

    // Optimistic UI update (Instant feedback)
    appendChatMessage({
      sender_id: playerState.id,
      sender_name: playerState.name,
      content,
      channel,
      role: playerState.role,
      timestamp: Date.now().toString(),
    }, true);

    input.value = '';
    input.focus();
  }

  window.sendMessage = sendMessage;

  // Enter key to send chat
  document.getElementById('chat-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendMessage();
  });

  function updateChatChannel(channel) {
    const indicator = document.getElementById('chat-channel');
    const input = document.getElementById('chat-input');
    const sendBtn = document.getElementById('chat-send-btn');
    if (!indicator || !input) return;

    indicator.textContent = channel;
    indicator.className = `chat-channel-indicator ${channel}`;

    if (!playerState.isAlive) {
      input.placeholder = "You are a ghost. Only the dead can hear you...";
      input.disabled = false;
      sendBtn.disabled = false;
    } else if (gameSnapshot.phase === 'NIGHT' && playerState.role !== 'WEREWOLF') {
      input.placeholder = "The night silences your voice...";
      input.disabled = true;
      sendBtn.disabled = true;
    } else {
      input.placeholder = "Speak your truth...";
      input.disabled = false;
      sendBtn.disabled = false;
    }
  }

  // ── Role Modal ────────────────────────────────
  function showRoleModal(role, flavorText) {
    const modal     = document.getElementById('role-modal');
    const iconEl    = document.getElementById('role-modal-icon');
    const nameEl    = document.getElementById('role-modal-name');
    const textEl    = document.getElementById('role-modal-text');

    iconEl.innerHTML = Icons.byRole(role, 100, { glowing: true });
    nameEl.textContent = role;
    nameEl.className = `role-modal-name ${role}`;
    textEl.textContent = flavorText;

    modal.style.display = 'flex';
  }

  window.closeRoleModal = function() {
    document.getElementById('role-modal').style.display = 'none';
  };

  // ── Game Over ─────────────────────────────────
  function showGameOver(event) {
    const overlay   = document.getElementById('game-over-overlay');
    const iconEl    = document.getElementById('game-over-icon');
    const titleEl   = document.getElementById('game-over-title');
    const winnerEl  = document.getElementById('game-over-winner');
    const narEl     = document.getElementById('game-over-narration');
    const rolesEl   = document.getElementById('final-roles');

    const wolvesWon = event.winner === 'WEREWOLVES';
    const isWolf = playerState.role === 'WEREWOLF';
    const playerWon = (wolvesWon && isWolf) || (!wolvesWon && !isWolf);

    iconEl.innerHTML = wolvesWon ? Icons.werewolf(80, true) : Icons.sun(80, true);
    
    titleEl.textContent = playerWon ? '— YOU WIN —' : '— YOU LOSE —';
    titleEl.style.color = playerWon 
        ? (wolvesWon ? '#ff1e4d' : '#ffaa00') 
        : '#666680'; // Dull color for losing
    
    winnerEl.textContent = wolvesWon 
      ? 'The Wolves Claim the Village'
      : 'The Village Purges the Darkness';
    
    narEl.textContent = event.narrator_text;

    // Reveal all roles
    if (event.players) {
      rolesEl.innerHTML = event.players.map(p => `
        <div class="final-role-chip">
          ${Icons.byRole(p.role, 16)}
          <span>${escHtml(p.name)} — ${p.role}</span>
        </div>
      `).join('');
    }

    // Give ALL players the ability to return to lobby in case the host leaves or disconnects
    document.getElementById('return-lobby-btn').style.display = 'block';

    overlay.style.display = 'flex';
  }

  window.returnToLobby = function() {
    socket.emit('return_lobby', {}, (res) => {
      if (!res.success) {
        showToastError(res.error);
      }
    });
  };

  window.exitGame = function() {
    sessionStorage.clear();
    window.location.href = '/';
  }

  // Hook phase events to go back to lobby
  socket.on('phase_update', (event) => {
    if (event.phase === 'LOBBY') {
      window.location.href = '/';
    }
  });

  // ── Narrator Text Animation ───────────────────
  let narratorTypeTimer = null;

  function updateNarrator(text) {
    if (!text) return;
    const el = document.getElementById('narrator-text');
    if (!el) return;

    clearTimeout(narratorTypeTimer);

    // Typewriter effect
    el.textContent = '';
    let i = 0;

    function typeChar() {
      if (i < text.length) {
        el.textContent += text.charAt(i);
        i++;
        narratorTypeTimer = setTimeout(typeChar, 28);
      } else {
        // Add blinking cursor placeholder after typing
        const cursor = document.createElement('span');
        cursor.className = 'narrator-cursor';
        cursor.textContent = '|';
        el.appendChild(cursor);
        
        // Log to chronicles when finished typing
        appendChronicle('Narrator', text, 'narrator-entry');
      }
    }

    typeChar();
  }

  // ── Village Chronicles ───────────────────────
  function appendChronicle(type, text, className = '') {
    const logContainer = document.getElementById('chronicles-log');
    if (!logContainer) return;

    // Prevent duplicate adjacent narrator messages
    if (logContainer.lastElementChild && logContainer.lastElementChild.dataset.text === text) {
      return; 
    }

    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const entry = document.createElement('div');
    entry.className = `chronicle-entry ${className}`;
    entry.dataset.text = text;
    
    entry.innerHTML = `
      <span class="chronicle-time">[${time}] ${type}:</span>
      <span class="chronicle-text">${escHtml(text)}</span>
    `;

    logContainer.appendChild(entry);
    logContainer.scrollTop = logContainer.scrollHeight;
  }

  // ── Elimination Animation ─────────────────────
  function highlightEliminated(playerId) {
    const card = document.getElementById(`pc-${playerId}`);
    if (!card) return;
    
    // Trigger intense CSS animation
    card.classList.add('dead-animation');
    
    setTimeout(() => {
      card.classList.remove('dead-animation');
      card.classList.add('dead');
    }, 2000);
  }

  function highlightShielded(playerId) {
    const card = document.getElementById(`pc-${playerId}`);
    if (!card) return;

    card.classList.add('shield-animation');
    
    setTimeout(() => {
      card.classList.remove('shield-animation');
    }, 3000);
  }

  // ── Audio Context & Synthetic SFX ──────────────
  let audioCtx = null;
  let heartbeatInterval = null;

  function initAudio() {
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        audioCtx = new AudioContext();
      }
    }
  }

  // Needs user interaction to unlock audio
  document.addEventListener('click', initAudio, { once: true });

  function playHowl() {
    if (document.hidden) return;
    const lastHowl = parseInt(localStorage.getItem('lastHowl') || '0');
    if (Date.now() - lastHowl < 3000) return;
    localStorage.setItem('lastHowl', Date.now().toString());

    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'sine';
    // Deep howl frequency sweep
    osc.frequency.setValueAtTime(300, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(500, audioCtx.currentTime + 1.5);
    osc.frequency.exponentialRampToValueAtTime(350, audioCtx.currentTime + 3);
    osc.frequency.linearRampToValueAtTime(0.01, audioCtx.currentTime + 4.5); // Fade pitch out

    // Volume envelope
    gain.gain.setValueAtTime(0, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.4, audioCtx.currentTime + 1);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 4);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 4.5);
  }

  function playHeartbeat() {
    stopHeartbeat();
    if (document.hidden) return;
    
    // Attempt leader election for continuous heartbeat
    const beatKey = `heartbeat_${gameSnapshot.dayCount}`;
    if (localStorage.getItem('currentHeartbeat') === beatKey) return;
    localStorage.setItem('currentHeartbeat', beatKey);

    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();

    let beat = 0;
    const playPulse = () => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(45, audioCtx.currentTime); // Low sub-bass
      osc.frequency.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);

      gain.gain.setValueAtTime(1, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      
      osc.start();
      osc.stop(audioCtx.currentTime + 0.5);
    };

    heartbeatInterval = setInterval(() => {
      playPulse();
      // Double beat logic
      setTimeout(playPulse, 250);
    }, 1200);
  }

  function stopHeartbeat() {
    if (heartbeatInterval) {
      clearInterval(heartbeatInterval);
      heartbeatInterval = null;
    }
  }

  // ── Toast Errors ──────────────────────────────
  let toastTimer = null;

  function showToastError(msg) {
    const toast = document.getElementById('error-toast');
    const text  = document.getElementById('error-toast-text');
    if (!toast || !text) return;

    text.textContent = msg;
    toast.style.display = 'flex';

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.style.display = 'none';
    }, 4000);
  }

  // ── Game State Apply ──────────────────────────
  function applyGameState(state) {
    if (!state) return;
    gameSnapshot.phase    = state.phase;
    gameSnapshot.players  = state.players;
    gameSnapshot.dayCount = state.day_count;

    updatePhaseUI(state.phase, state.day_count);
    updatePlayerList(state.players);
  }

  // ── HUD Update ────────────────────────────────
  function updateSelfRoleHUD() {
    const roleIcon = document.getElementById('self-role-icon');
    const roleText = document.getElementById('self-role-text');

    if (roleIcon) roleIcon.innerHTML = Icons.byRole(playerState.role, 16);
    if (roleText) roleText.textContent = playerState.role || '?';
  }

  // Initialize
  initGame();
}

// ─────────────────────────────────────────────
// Utility Functions (shared)
// ─────────────────────────────────────────────
function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
