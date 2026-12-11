/**
 * Real-time Live2D Skeletal, 2.5D Parallax & Couture Cloth/Feather Physics Engine
 * for the 16-layer Victorian Aristocrat Songbird.
 */
class AristocratBirdLive2D {
  constructor(rig) {
    this.rig = rig;
    this.layers = {};
    this.blushImg = null;
    this.ready = false;

    this.stageX = 450;
    this.stageY = 500;
    this.scale = 0.72;

    // Live2D Cubism Parameters
    this.params = {
      ParamAngleX: 0,
      ParamAngleY: 0,
      ParamAngleZ: 0,
      ParamBodyAngleX: 0,
      ParamBodyAngleZ: 0,
      ParamEyeOpen: 1,
      ParamEyeSmile: 0,
      ParamEyeBallX: 0,
      ParamEyeBallY: 0,
      ParamMouthOpenY: 0,
      ParamWingFlap: 0,
      ParamFeatherSway: 0,
      ParamCapeSway: 0,
      ParamBreath: 0.5,
      ParamCheek: 0.0,
    };
    this.targetParams = { ...this.params };
    this.manualLock = {};

    // Expression & action timers
    this.expression = "idle"; // idle | happy | regal | sparkle | sleepy | surprised
    this.expressionTimer = 0;
    this.blinkTimer = 2.2 + Math.random() * 2.4;
    this.blinkProgress = 0;
    this.isBlinking = false;

    this.chirpTimer = 0;
    this.singTimer = 0;
    this.eatTimer = 0;
    this.petGlow = 0;
    this.flapBurst = 0;

    // 5 Dedicated Spring-Damper Physics Chains
    this.springs = {
      feather: { val: 0, vel: 0 },
      capeL: { val: 0, vel: 0 },
      capeR: { val: 0, vel: 0 },
      bow: { val: 0, vel: 0 },
      wing: { val: 0, vel: 0 },
      squash: { val: 0, vel: 0 },
    };
    this.prevHeadZ = 0;
    this.prevHeadX = 0;
    this.prevBodyX = 0;

    // Inspector & Exploded view
    this.explodeFactor = 0;
    this.highlightedLayer = null;
    this.liveBones = {};

    // Carefully spaced explode vectors so ALL 16 layers fan out cleanly in 1280px viewports
    this.explodeVectors = {
      "01_branch": { dx: 0, dy: 140 },
      "02_wing_L": { dx: -255, dy: -20 },
      "03_foot_L": { dx: -110, dy: 115 },
      "04_foot_R": { dx: 110, dy: 115 },
      "05_body": { dx: 0, dy: 25 },
      "06_wing_R": { dx: 250, dy: 15 },
      "07_head_base": { dx: 0, dy: -85 },
      "08_eye_pupil": { dx: 105, dy: -115 },
      "09_beak_lower": { dx: -175, dy: -75 },
      "10_beak_upper": { dx: -185, dy: -130 },
      "11_cape_back": { dx: 0, dy: 100 },
      "12_cape_left": { dx: -230, dy: 85 },
      "13_cape_right": { dx: 240, dy: 90 },
      "14_bow_cameo": { dx: -85, dy: 35 },
      "15_beret": { dx: 120, dy: -185 },
      "16_beret_feather": { dx: 245, dy: -200 },
    };
  }

  async loadAssets() {
    const loads = this.rig.layers.map((meta) => {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          this.layers[meta.id] = { meta, img, visible: true };
          resolve();
        };
        img.onerror = () => resolve();
        img.src = (window.LIVE2D_ASSETS && window.LIVE2D_ASSETS[meta.file]) || meta.file;
      });
    });
    loads.push(
      new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          this.blushImg = img;
          resolve();
        };
        img.onerror = () => resolve();
        img.src = (window.LIVE2D_ASSETS && window.LIVE2D_ASSETS[this.rig.blush.file]) || this.rig.blush.file;
      })
    );
    await Promise.all(loads);
    this.ready = true;
  }

  setWardrobe(preset) {
    // preset: full | beret | cape | bare
    const map = {
      full: { cape: true, bow: true, beret: true, feather: true },
      beret: { cape: false, bow: false, beret: true, feather: true },
      cape: { cape: true, bow: true, beret: false, feather: false },
      bare: { cape: false, bow: false, beret: false, feather: false },
    };
    const cfg = map[preset] || map.full;
    for (const entry of Object.values(this.layers)) {
      const g = entry.meta.group;
      if (g in cfg) entry.visible = cfg[g];
    }
    this.springs.capeL.vel += 6;
    this.springs.capeR.vel -= 6;
    this.springs.feather.vel += 10;
    this.springs.squash.vel += 2.5;
  }

  setExpression(expr, duration = 0) {
    this.expression = expr;
    this.expressionTimer = duration;
  }

  triggerChirp(duration = 0.36) {
    this.chirpTimer = Math.max(this.chirpTimer, duration);
    this.springs.feather.vel += 12;
    this.springs.squash.vel += 2.2;
  }

  triggerSing(duration = 1.65) {
    this.singTimer = duration;
    this.setExpression("happy", duration + 0.35);
    this.springs.feather.vel += 16;
    this.springs.capeL.vel += 7;
    this.springs.capeR.vel -= 7;
  }

  triggerPet() {
    this.petGlow = 1.0;
    this.springs.feather.vel -= 11;
    this.springs.squash.vel -= 2.0;
    this.springs.bow.vel += 4;
  }

  triggerFeatherTap() {
    this.springs.feather.vel += 26;
    this.triggerChirp(0.28);
  }

  triggerCapeSwish() {
    this.springs.capeL.vel += 14;
    this.springs.capeR.vel -= 14;
    this.springs.bow.vel += 12;
    this.springs.squash.vel += 2.0;
  }

  triggerFlap(strength = 1.0) {
    this.flapBurst = Math.max(this.flapBurst, 0.6 * strength);
    this.springs.wing.vel += 16 * strength;
    this.springs.capeL.vel += 13 * strength;
    this.springs.capeR.vel -= 13 * strength;
    this.springs.feather.vel += 14 * strength;
    this.springs.squash.vel += 3.8 * strength;
  }

  triggerEat(duration = 1.0) {
    this.eatTimer = duration;
    this.setExpression("happy", duration + 0.5);
    this.springs.feather.vel += 12;
    this.springs.squash.vel += 2.5;
  }

  stepSpring(sp, target, stiffness, damping, dt) {
    const f = (target - sp.val) * stiffness;
    sp.vel += f * dt;
    sp.vel *= Math.exp(-damping * dt);
    sp.val += sp.vel * dt;
  }

  getHeadScreenPos() {
    // Root anchor at (420, 805), head center at (376, 322)
    return {
      x: this.stageX + (376 - 420) * this.scale,
      y: this.stageY + (322 - 805) * this.scale,
    };
  }

  getBeakScreenPos() {
    return {
      x: this.stageX + (292 - 420) * this.scale,
      y: this.stageY + (278 - 805) * this.scale,
    };
  }

  hitTest(px, py) {
    const mx = (px - this.stageX) / this.scale + 420;
    const my = (py - this.stageY) / this.scale + 805;
    if (this.layers["16_beret_feather"]?.visible && mx > 432 && mx < 605 && my > 205 && my < 345) {
      return "feather";
    }
    if (mx > 250 && mx < 515 && my > 190 && my < 435) return "head";
    if (this.layers["14_bow_cameo"]?.visible && mx > 265 && mx < 470 && my > 498 && my < 672) {
      return "bow";
    }
    if ((this.layers["12_cape_left"]?.visible || this.layers["13_cape_right"]?.visible) && mx > 175 && mx < 645 && my > 440 && my < 755) {
      return "cape";
    }
    if (mx > 445 && mx < 610 && my > 450 && my < 775) return "wing";
    if (mx > 225 && mx < 580 && my > 435 && my < 800) return "belly";
    return null;
  }

  update(dt, time, lookTarget, autoAnimate = true) {
    dt = Math.min(dt, 0.05);
    if (this.expressionTimer > 0) {
      this.expressionTimer -= dt;
      if (this.expressionTimer <= 0) this.expression = "idle";
    }

    this.petGlow = Math.max(0, this.petGlow - dt * 1.25);
    this.flapBurst = Math.max(0, this.flapBurst - dt * 1.5);
    this.chirpTimer = Math.max(0, this.chirpTimer - dt);
    this.singTimer = Math.max(0, this.singTimer - dt);
    this.eatTimer = Math.max(0, this.eatTimer - dt);

    if (autoAnimate) {
      const breath = 0.5 + 0.5 * Math.sin(time * 2.1);
      if (!this.manualLock.ParamBreath) this.targetParams.ParamBreath = breath;

      let dx = 0, dy = 0;
      if (lookTarget) {
        const hs = this.getHeadScreenPos();
        dx = Math.max(-1, Math.min(1, (lookTarget.x - hs.x) / 380));
        dy = Math.max(-1, Math.min(1, (lookTarget.y - hs.y) / 300));
      }

      const idleX = Math.sin(time * 0.78) * 3.8;
      const idleY = Math.cos(time * 0.62) * 2.8;
      const idleZ = Math.sin(time * 0.68) * 3.2;

      let aX = dx * 20 + idleX;
      let aY = -dy * 16 + idleY;
      let aZ = dx * 7.5 + idleZ;
      let bX = dx * 4.2 + Math.sin(time * 0.78) * 1.4;
      let bZ = dx * 2.6 + Math.sin(time * 0.68) * 1.2;

      if (this.expression === "regal") {
        aY += 10;
        aZ -= 5;
      }
      if (this.singTimer > 0) {
        aZ += Math.sin(time * 9.5) * 9;
        aY += Math.sin(time * 19) * 5.5 + 6;
      }
      if (this.petGlow > 0.05) {
        aZ += Math.sin(time * 5.2) * 7 * this.petGlow;
        aY -= 8 * this.petGlow;
      }
      if (this.eatTimer > 0) {
        aY -= Math.abs(Math.sin(time * 15)) * 14;
      }

      if (!this.manualLock.ParamAngleX) this.targetParams.ParamAngleX = aX;
      if (!this.manualLock.ParamAngleY) this.targetParams.ParamAngleY = aY;
      if (!this.manualLock.ParamAngleZ) this.targetParams.ParamAngleZ = aZ;
      if (!this.manualLock.ParamBodyAngleX) this.targetParams.ParamBodyAngleX = bX;
      if (!this.manualLock.ParamBodyAngleZ) this.targetParams.ParamBodyAngleZ = bZ;
      if (!this.manualLock.ParamEyeBallX) this.targetParams.ParamEyeBallX = dx;
      if (!this.manualLock.ParamEyeBallY) this.targetParams.ParamEyeBallY = dy;

      // Natural blinking
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0 && !this.isBlinking) {
        this.isBlinking = true;
        this.blinkProgress = 0;
        this.blinkTimer = 2.6 + Math.random() * 3.8;
      }
      let blinkClose = 0;
      if (this.isBlinking) {
        this.blinkProgress += dt * 8.2;
        if (this.blinkProgress >= Math.PI) {
          this.isBlinking = false;
        } else {
          blinkClose = Math.sin(this.blinkProgress);
        }
      }

      let eyeOpen = 1.0 - blinkClose;
      let eyeSmile = 0.0;
      let cheek = this.petGlow * 0.85;

      if (this.expression === "happy" || this.petGlow > 0.35) {
        eyeSmile = Math.max(this.expression === "happy" ? 1 : 0, this.petGlow);
        eyeOpen = Math.min(eyeOpen, 1.0 - eyeSmile * 0.94);
        cheek = Math.max(cheek, 0.72);
      } else if (this.expression === "sleepy") {
        eyeOpen = 0.18 + 0.06 * Math.sin(time * 1.2);
        if (!this.manualLock.ParamAngleY) this.targetParams.ParamAngleY = -10 + Math.sin(time) * 3;
      } else if (this.expression === "surprised") {
        eyeOpen = 1.0;
      }

      if (!this.manualLock.ParamEyeOpen) this.targetParams.ParamEyeOpen = eyeOpen;
      if (!this.manualLock.ParamEyeSmile) this.targetParams.ParamEyeSmile = eyeSmile;
      if (!this.manualLock.ParamCheek) this.targetParams.ParamCheek = cheek;

      // Beak mouth animation
      let mouth = 0;
      if (this.singTimer > 0) {
        mouth = 0.3 + 0.7 * Math.abs(Math.sin(time * 15));
      } else if (this.eatTimer > 0) {
        mouth = 0.2 + 0.75 * Math.abs(Math.sin(time * 20));
      } else if (this.chirpTimer > 0) {
        mouth = Math.abs(Math.sin(time * 22)) * 0.88;
      } else if (this.expression === "surprised") {
        mouth = 0.42;
      }
      if (!this.manualLock.ParamMouthOpenY) this.targetParams.ParamMouthOpenY = mouth;

      let wingT = 0.03 * Math.sin(time * 2.1);
      if (this.flapBurst > 0) wingT = 0.42 + 0.58 * Math.abs(Math.sin(time * 25));
      if (!this.manualLock.ParamWingFlap) this.targetParams.ParamWingFlap = Math.max(0, wingT);

      const breeze = Math.sin(time * 1.65) * 0.16 + Math.sin(time * 2.9) * 0.06;
      if (!this.manualLock.ParamFeatherSway) this.targetParams.ParamFeatherSway = breeze;
      if (!this.manualLock.ParamCapeSway) this.targetParams.ParamCapeSway = Math.sin(time * 1.35) * 0.12;
    }

    // Smooth parameter interpolation
    const sm = 1 - Math.exp(-11 * dt);
    const fast = 1 - Math.exp(-24 * dt);
    for (const k of Object.keys(this.params)) {
      const r = (k === "ParamEyeOpen" || k === "ParamMouthOpenY") ? fast : sm;
      this.params[k] += (this.targetParams[k] - this.params[k]) * r;
    }

    // Spring-damper secondary physics driven by head & body motion!
    const headVelZ = (this.params.ParamAngleZ - this.prevHeadZ) / Math.max(dt, 0.008);
    const headVelX = (this.params.ParamAngleX - this.prevHeadX) / Math.max(dt, 0.008);
    const bodyVelX = (this.params.ParamBodyAngleX - this.prevBodyX) / Math.max(dt, 0.008);
    this.prevHeadZ = this.params.ParamAngleZ;
    this.prevHeadX = this.params.ParamAngleX;
    this.prevBodyX = this.params.ParamBodyAngleX;

    this.stepSpring(this.springs.feather, this.params.ParamFeatherSway - headVelZ * 0.025 - headVelX * 0.015, 115, 5.2, dt);
    this.stepSpring(this.springs.capeL, this.params.ParamCapeSway - bodyVelX * 0.03 + this.params.ParamWingFlap * 0.45, 78, 6.2, dt);
    this.stepSpring(this.springs.capeR, -this.params.ParamCapeSway - bodyVelX * 0.03 - this.params.ParamWingFlap * 0.45, 78, 6.2, dt);
    this.stepSpring(this.springs.bow, -bodyVelX * 0.035 + this.params.ParamCapeSway * 0.5, 95, 5.8, dt);
    this.stepSpring(this.springs.wing, this.params.ParamWingFlap, 165, 9.2, dt);
    this.stepSpring(this.springs.squash, 0, 125, 8.0, dt);
  }

  recordBone(ctx, id, lx, ly) {
    const m = ctx.getTransform();
    this.liveBones[id] = {
      x: m.a * lx + m.c * ly + m.e,
      y: m.b * lx + m.d * ly + m.f,
    };
  }

  drawLayer(ctx, id, dx = 0, dy = 0, rot = 0, sx = 1, sy = 1, alpha = 1) {
    const entry = this.layers[id];
    if (!entry || !entry.visible) return;
    const { meta, img } = entry;
    const exp = this.explodeVectors[id] || { dx: 0, dy: 0 };
    const ex = exp.dx * this.explodeFactor;
    const ey = exp.dy * this.explodeFactor;

    ctx.save();
    ctx.translate(meta.pivotX + dx + ex, meta.pivotY + dy + ey);
    if (rot !== 0) ctx.rotate(rot);
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);

    if (this.highlightedLayer && this.highlightedLayer !== id) {
      ctx.globalAlpha = alpha * 0.24;
    } else {
      ctx.globalAlpha = alpha;
    }

    if (this.highlightedLayer === id) {
      ctx.shadowColor = "rgba(255, 212, 112, 0.98)";
      ctx.shadowBlur = 22;
    }

    ctx.drawImage(img, meta.x - meta.pivotX, meta.y - meta.pivotY, meta.w, meta.h);
    ctx.restore();
  }

  drawEyeSystem(ctx, faceParX, faceParY) {
    const eye = this.rig.eye;
    const entry = this.layers["08_eye_pupil"];
    if (!entry) return;

    const exp = this.explodeVectors["08_eye_pupil"] || { dx: 0, dy: 0 };
    const ex = exp.dx * this.explodeFactor;
    const ey = exp.dy * this.explodeFactor;
    const bx = this.params.ParamEyeBallX * eye.maxMoveX;
    const by = this.params.ParamEyeBallY * eye.maxMoveY;

    // 1. Clipped moving pupil & warm catchlight
    if (entry.visible) {
      ctx.save();
      if (this.explodeFactor < 0.08) {
        ctx.beginPath();
        ctx.ellipse(eye.cx + faceParX * 0.45, eye.cy + faceParY * 0.45, eye.rx * 0.96, eye.ry * 0.96, 0, 0, Math.PI * 2);
        ctx.clip();
      }
      const { meta, img } = entry;
      ctx.translate(meta.pivotX + faceParX * 0.62 + bx + ex, meta.pivotY + faceParY * 0.62 + by + ey);
      const pScale = this.expression === "surprised" ? 0.92 : 1.0;
      ctx.scale(pScale, pScale);
      if (this.highlightedLayer && this.highlightedLayer !== "08_eye_pupil") ctx.globalAlpha = 0.24;
      if (this.highlightedLayer === "08_eye_pupil") {
        ctx.shadowColor = "rgba(255, 212, 112, 0.98)";
        ctx.shadowBlur = 18;
      }
      ctx.drawImage(img, meta.x - meta.pivotX, meta.y - meta.pivotY, meta.w, meta.h);

      // Golden aristocrat sparkle star in eye!
      if (this.expression === "sparkle" && this.params.ParamEyeOpen > 0.4) {
        ctx.fillStyle = "#fff4c2";
        ctx.shadowColor = "#ffd56b";
        ctx.shadowBlur = 8;
        this.drawStar(ctx, -3, -3, 6.5, 2.2);
        ctx.fillStyle = "#ffffff";
        this.drawStar(ctx, 4, 4, 3.2, 1.1);
      }
      ctx.restore();
    }

    // 2. Smooth photographic feathered eyelids (for both main right eye and tiny far-left eye)
    const open = this.params.ParamEyeOpen;
    const smile = this.params.ParamEyeSmile;
    if (this.explodeFactor < 0.14 && (open < 0.96 || smile > 0.08)) {
      const alpha = 1.0 - this.explodeFactor / 0.14;
      const eyesToLid = [
        { cx: eye.cx + faceParX * 0.48, cy: eye.cy + faceParY * 0.48, rx: eye.rx + 1.5, ry: eye.ry + 1.5, lw: 3.4 },
        { cx: eye.farCx + faceParX * 0.48, cy: eye.farCy + faceParY * 0.48, rx: eye.farRx + 1, ry: eye.farRy + 1, lw: 2.2 },
      ];
      for (const e of eyesToLid) {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
        ctx.clip();

        const closeF = 1.0 - Math.max(0, Math.min(1, open));
        const lidY = e.cy - e.ry + closeF * (e.ry * 2.1);

        ctx.fillStyle = eye.lidColor;
        ctx.fillRect(e.cx - e.rx - 4, e.cy - e.ry - 4, (e.rx + 4) * 2, Math.max(0, lidY - (e.cy - e.ry - 4)));

        ctx.strokeStyle = "#e8dcc8";
        ctx.lineWidth = e.lw * 0.65;
        ctx.lineCap = "round";

        if (smile > 0.35 && closeF > 0.5) {
          ctx.fillStyle = eye.lidColor;
          ctx.fillRect(e.cx - e.rx - 4, e.cy - e.ry - 4, (e.rx + 4) * 2, (e.ry + 4) * 2);
          ctx.beginPath();
          const aw = e.rx * 0.78;
          const ah = e.ry * 0.42;
          ctx.moveTo(e.cx - aw, e.cy + ah * 0.45);
          ctx.quadraticCurveTo(e.cx, e.cy - ah * 1.2, e.cx + aw, e.cy + ah * 0.45);
          ctx.stroke();
        } else if (closeF > 0.05) {
          ctx.beginPath();
          const dip = (closeF - 0.5) * e.ry * 0.45;
          ctx.moveTo(e.cx - e.rx, lidY - 2);
          ctx.quadraticCurveTo(e.cx, lidY + dip, e.cx + e.rx, lidY - 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  drawStar(ctx, cx, cy, outerR, innerR) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / 4;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  render(ctx) {
    if (!this.ready) return;
    const p = this.params;
    const sp = this.springs;

    const breathY = 1.0 + (p.ParamBreath - 0.5) * 0.034 + sp.squash.val * 0.028;
    const breathX = 1.0 - (p.ParamBreath - 0.5) * 0.02 - sp.squash.val * 0.02;
    const bodyRot = (p.ParamBodyAngleZ * Math.PI) / 180;
    const bodyShiftX = p.ParamBodyAngleX * 1.4;
    const bodyShiftY = -(p.ParamBreath - 0.5) * 5.0;

    const headRot = (p.ParamAngleZ * Math.PI) / 180;
    const headParX = p.ParamAngleX * 0.48;
    const headParY = -p.ParamAngleY * 0.40;
    const faceParX = p.ParamAngleX * 0.34;
    const faceParY = -p.ParamAngleY * 0.28;
    const backParX = -p.ParamAngleX * 0.22;

    const wingLRot = (sp.wing.val * 26 + (p.ParamBreath - 0.5) * 2.5) * (Math.PI / 180);
    const wingRRot = -(sp.wing.val * 34 + (p.ParamBreath - 0.5) * 3.5) * (Math.PI / 180);
    const capeLRot = (sp.capeL.val * 10 + (p.ParamBreath - 0.5) * 2.5) * (Math.PI / 180);
    const capeRRot = (sp.capeR.val * 10 - (p.ParamBreath - 0.5) * 2.5) * (Math.PI / 180);
    const bowRot = (sp.bow.val * 11) * (Math.PI / 180);
    const featherRot = (sp.feather.val * 18 + p.ParamAngleZ * 0.35) * (Math.PI / 180);

    // Lower beak hinges down around (346, 310); upper beak lifts slightly
    const beakLRot = -p.ParamMouthOpenY * 0.28;
    const beakURot = p.ParamMouthOpenY * 0.08;

    ctx.save();
    ctx.translate(this.stageX, this.stageY);
    ctx.scale(this.scale, this.scale);
    ctx.translate(-420, -805);

    this.recordBone(ctx, "root", 420, 805);

    // 01_branch (anchored cleanly at root!)
    this.drawLayer(ctx, "01_branch");

    // 11_cape_back (behind lower belly, moves with body)
    ctx.save();
    ctx.translate(395 + bodyShiftX, 710 + bodyShiftY);
    ctx.rotate(bodyRot);
    ctx.scale(breathX, breathY);
    ctx.translate(-395, -710);
    this.recordBone(ctx, "body", 395, 710);

    this.drawLayer(ctx, "11_cape_back", backParX * 0.4, 0, capeLRot * 0.25);

    // 02_wing_L (behind body)
    ctx.save();
    this.drawLayer(ctx, "02_wing_L", backParX * 0.4, 0, wingLRot);
    ctx.translate(268, 495);
    ctx.rotate(wingLRot);
    this.recordBone(ctx, "wing_L", -14, 105);
    ctx.restore();
    ctx.restore();

    // 03 & 04: Feet gripping branch firmly at Root!
    this.drawLayer(ctx, "03_foot_L");
    this.drawLayer(ctx, "04_foot_R");

    // Body Group: Torso, Right Wing, Head, Victorian Cape & Bow!
    ctx.save();
    ctx.translate(395 + bodyShiftX, 710 + bodyShiftY);
    ctx.rotate(bodyRot);
    ctx.scale(breathX, breathY);
    ctx.translate(-395, -710);

    // 05_body (Natural fluffy torso from Photo 2)
    this.drawLayer(ctx, "05_body");

    // 06_wing_R (Detailed brown wing from Photo 2)
    ctx.save();
    this.drawLayer(ctx, "06_wing_R", -backParX * 0.35, 0, wingRRot);
    ctx.translate(470, 480);
    ctx.rotate(wingRRot);
    this.recordBone(ctx, "wing_R", 92, 185);
    ctx.restore();

    // ===== NECK -> HEAD HIERARCHY =====
    this.recordBone(ctx, "neck", 382, 412);
    ctx.save();
    ctx.translate(382 + headParX, 412 + headParY);
    ctx.rotate(headRot);
    const turnSq = 1.0 - Math.abs(p.ParamAngleX / 30) * 0.04;
    ctx.scale(turnSq, 1.0);
    ctx.translate(-382, -412);
    this.recordBone(ctx, "head", 376, 322);

    // 07_head_base
    this.drawLayer(ctx, "07_head_base");

    // 08_eye_pupil + Dynamic Eyelids
    this.drawEyeSystem(ctx, faceParX, faceParY);
    this.recordBone(ctx, "eye", this.rig.eye.cx + faceParX * 0.55, this.rig.eye.cy + faceParY * 0.55);

    // Subtle warm cheek blush when petted / happy
    if (this.blushImg && p.ParamCheek > 0.02 && this.explodeFactor < 0.2) {
      ctx.save();
      ctx.globalAlpha = p.ParamCheek * (1.0 - this.explodeFactor / 0.2);
      const b = this.rig.blush;
      ctx.drawImage(this.blushImg, b.x + faceParX * 0.45, b.y + faceParY * 0.45, b.w, b.h);
      ctx.restore();
    }

    // 09_beak_lower & 10_beak_upper
    this.drawLayer(ctx, "09_beak_lower", faceParX * 0.72, faceParY * 0.65 + p.ParamMouthOpenY * 3.5, beakLRot);
    this.recordBone(ctx, "beak_L", 296 + faceParX * 0.72, 290 + faceParY * 0.65 + p.ParamMouthOpenY * 8);

    this.drawLayer(ctx, "10_beak_upper", faceParX * 0.75, faceParY * 0.68 - p.ParamMouthOpenY * 1.5, beakURot);
    this.recordBone(ctx, "beak_U", 286 + faceParX * 0.75, 260 + faceParY * 0.68);

    // 15_beret (Burgundy velvet beret riding on Head with subtle 2.5D parallax!)
    this.drawLayer(ctx, "15_beret", -backParX * 0.45, faceParY * 0.25, headRot * 0.12);
    this.recordBone(ctx, "beret", 400 - backParX * 0.45, 248 + faceParY * 0.25);

    // 16_beret_feather (Gold pearl pin + wispy feather plume with Spring Physics!)
    ctx.save();
    this.drawLayer(ctx, "16_beret_feather", -backParX * 0.6, faceParY * 0.3, featherRot);
    ctx.translate(454 - backParX * 0.6, 292 + faceParY * 0.3);
    ctx.rotate(featherRot);
    this.recordBone(ctx, "feather", 105, -48);
    ctx.restore();

    ctx.restore(); // end head

    // ===== VICTORIAN TWEED CAPE & CAMEO BOW (Layered over chest & collar!) =====
    // 12_cape_left
    ctx.save();
    this.drawLayer(ctx, "12_cape_left", faceParX * 0.22, 0, capeLRot);
    ctx.translate(292, 482);
    ctx.rotate(capeLRot);
    this.recordBone(ctx, "cape_L", -68, 178);
    ctx.restore();

    // 13_cape_right (with gold chain & ornate buttons)
    ctx.save();
    this.drawLayer(ctx, "13_cape_right", faceParX * 0.22, 0, capeRRot);
    ctx.translate(462, 476);
    ctx.rotate(capeRRot);
    this.recordBone(ctx, "cape_R", 98, 185);
    ctx.restore();

    // 14_bow_cameo (Velvet bow + pearl Victorian cameo with pendulum physics)
    ctx.save();
    this.drawLayer(ctx, "14_bow_cameo", faceParX * 0.38, faceParY * 0.15, bowRot);
    ctx.translate(354, 548);
    ctx.rotate(bowRot);
    this.recordBone(ctx, "bow", 4, 88);
    ctx.restore();

    ctx.restore(); // end body
    ctx.restore(); // end model
  }

  renderSkeleton(ctx, dpr = 1) {
    if (!this.ready || !this.liveBones.root) return;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const edges = [
      ["root", "body", "#52e5ff"],
      ["body", "wing_L", "#68f29c"],
      ["body", "wing_R", "#68f29c"],
      ["body", "cape_L", "#f8c967"],
      ["body", "cape_R", "#f8c967"],
      ["body", "bow", "#ff789e"],
      ["body", "neck", "#52e5ff"],
      ["neck", "head", "#52e5ff"],
      ["head", "eye", "#fff275"],
      ["head", "beak_U", "#ff9e6d"],
      ["head", "beak_L", "#ff6b6b"],
      ["head", "beret", "#ff87d8"],
      ["beret", "feather", "#ffe082"],
    ];

    for (const [aId, bId, color] of edges) {
      // Hide outfit bones cleanly when those outfit pieces are toggled off
      if ((bId === "cape_L" && !this.layers["12_cape_left"]?.visible) ||
          (bId === "cape_R" && !this.layers["13_cape_right"]?.visible) ||
          (bId === "bow" && !this.layers["14_bow_cameo"]?.visible) ||
          (bId === "beret" && !this.layers["15_beret"]?.visible) ||
          (bId === "feather" && !this.layers["16_beret_feather"]?.visible)) {
        continue;
      }
      const a = this.liveBones[aId];
      const b = this.liveBones[bId];
      if (!a || !b) continue;
      const ax = a.x / dpr, ay = a.y / dpr;
      const bx = b.x / dpr, by = b.y / dpr;
      const dx = bx - ax, dy = by - ay;
      const len = Math.hypot(dx, dy);
      if (len < 2) continue;
      const nx = -dy / len, ny = dx / len;
      const w = Math.min(7.5, len * 0.14);
      const mx = ax + dx * 0.24, my = ay + dy * 0.24;

      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(mx + nx * w, my + ny * w);
      ctx.lineTo(bx, by);
      ctx.lineTo(mx - nx * w, my - ny * w);
      ctx.closePath();
      ctx.fillStyle = color + "44";
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.9;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.stroke();
    }

    ctx.shadowBlur = 0;
    const labels = {
      root: "Root",
      body: "Body",
      neck: "Neck",
      head: "Head",
      beret: "Beret",
      feather: "Feather (Physics)",
      cape_L: "Cape_L (Cloth)",
      cape_R: "Cape_R (Cloth)",
      bow: "Bow (Pendulum)",
      wing_R: "Wing_R",
      beak_L: "Jaw",
    };

    for (const [id, pt] of Object.entries(this.liveBones)) {
      if ((id === "cape_L" && !this.layers["12_cape_left"]?.visible) ||
          (id === "cape_R" && !this.layers["13_cape_right"]?.visible) ||
          (id === "bow" && !this.layers["14_bow_cameo"]?.visible) ||
          (id === "beret" && !this.layers["15_beret"]?.visible) ||
          (id === "feather" && !this.layers["16_beret_feather"]?.visible)) {
        continue;
      }
      const x = pt.x / dpr, y = pt.y / dpr;
      ctx.beginPath();
      ctx.arc(x, y, id === "root" || id === "head" ? 6 : 4.2, 0, Math.PI * 2);
      ctx.fillStyle = "#181012";
      ctx.strokeStyle = "#ffd97d";
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();

      if (labels[id]) {
        ctx.font = "600 10.5px 'Inter', system-ui, sans-serif";
        const txt = labels[id];
        const tw = ctx.measureText(txt).width;
        const lx = x + 9, ly = y - 6;
        ctx.fillStyle = "rgba(24, 16, 18, 0.84)";
        ctx.beginPath();
        ctx.roundRect(lx - 4, ly - 10, tw + 8, 15, 4);
        ctx.fill();
        ctx.fillStyle = "#ffecc0";
        ctx.fillText(txt, lx, ly + 1);
      }
    }
    ctx.restore();
  }

  renderExplodeLabels(ctx) {
    if (this.explodeFactor < 0.25) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (this.explodeFactor - 0.25) / 0.4);
    ctx.font = "600 10.8px 'Inter', system-ui, sans-serif";
    for (const meta of this.rig.layers) {
      const entry = this.layers[meta.id];
      if (!entry || !entry.visible) continue;
      const exp = this.explodeVectors[meta.id] || { dx: 0, dy: 0 };
      const mx = meta.pivotX + exp.dx * this.explodeFactor;
      const my = meta.pivotY + exp.dy * this.explodeFactor;
      const sx = this.stageX + (mx - 420) * this.scale;
      const sy = this.stageY + (my - 805) * this.scale;

      const lbl = meta.id;
      const tw = ctx.measureText(lbl).width;
      const hi = this.highlightedLayer === meta.id;
      ctx.fillStyle = hi ? "rgba(196, 134, 48, 0.96)" : "rgba(26, 18, 20, 0.84)";
      ctx.strokeStyle = hi ? "#ffe7a8" : "rgba(255, 224, 168, 0.32)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(sx - tw / 2 - 6, sy - 9, tw + 12, 18, 9);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff6e5";
      ctx.textAlign = "center";
      ctx.fillText(lbl, sx, sy + 3.5);
    }
    ctx.restore();
  }
}

window.AristocratBirdLive2D = AristocratBirdLive2D;
