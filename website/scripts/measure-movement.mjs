import * as THREE from 'three';
import { Player } from '../src/game/Player.js';
import { PLAYER } from '../src/game/constants.js';

const flatMap = {
  getGroundHeightForPlayer: () => 0,
  blocksRampSideEntry: () => false,
  intersects: () => false,
};

function makePlayer() {
  const camera = new THREE.PerspectiveCamera();
  const weaponState = {
    isFists: () => false,
    onChange: () => () => {},
  };
  const player = new Player(camera, null, weaponState, flatMap);
  player.position.set(0, PLAYER.HEIGHT, 0);
  player.velocity.set(0, 0, 0);
  player.onGround = true;
  player.jumpsUsed = 0;
  player.yaw = 0;
  return player;
}

function measureJump() {
  const player = makePlayer();
  const start = player.position.y;
  player.setKey('jump', true);
  let peak = start;
  let frames = 0;
  for (let i = 0; i < 400; i++) {
    player.update(1 / 60);
    if (i === 0) player.setKey('jump', false);
    peak = Math.max(peak, player.position.y);
    frames = i;
    if (player.onGround && i > 3) break;
  }
  return { start, peak, height: peak - start, frames, vy: PLAYER.JUMP_VELOCITY, g: PLAYER.GRAVITY };
}

function measureSlide() {
  const player = makePlayer();
  player.setKey('forward', true);
  for (let i = 0; i < 90; i++) player.update(1 / 60);
  const start = player.position.clone();
  const speedBefore = Math.hypot(player.velocity.x, player.velocity.z);
  player.setKey('slide', true);
  player.update(1 / 60);
  player.setKey('slide', false);
  let frames = 1;
  while (player.slideTimer > 0 && frames < 600) {
    player.update(1 / 60);
    frames++;
  }
  const end = player.position.clone();
  const during = Math.hypot(end.x - start.x, end.z - start.z);
  const afterSlide = player.position.clone();
  for (let i = 0; i < 30; i++) player.update(1 / 60);
  const coast = Math.hypot(player.position.x - start.x, player.position.z - start.z);
  return {
    speedBefore,
    during,
    coast,
    frames,
    endSpeed: Math.hypot(player.velocity.x, player.velocity.z),
    slide: {
      speed: PLAYER.SLIDE_SPEED,
      max: PLAYER.SLIDE_MAX_SPEED,
      drag: PLAYER.SLIDE_DRAG,
      duration: PLAYER.SLIDE_DURATION,
      accel: PLAYER.SLIDE_ACCEL,
    },
    delta: { x: end.x - start.x, z: end.z - start.z },
    after: { x: afterSlide.x, z: afterSlide.z },
  };
}

console.log(JSON.stringify({ jump: measureJump(), slide: measureSlide() }, null, 2));
