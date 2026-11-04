import React, { useEffect, useRef } from 'react';

/**
 * DnaHelixCanvas - Progressive 3D DNA Construction with Wireframe Background Prisms
 * 
 * 1. Background Wireframe Prisms:
 *    Floating isometric 3D glass cuboids representing the software territories
 *    (L1 Entrada & Telas, L2 Domínio & Regras, L3 Dados & Tabelas, Git & Órbita).
 * 
 * 2. Sober & Discreet Color Palette:
 *    - Backbones: Ice-cyan (#38bdf8) and Architectural Slate (#94a3b8).
 *    - Nodes / Base pairs: Clean white (#f8fafc) and subtle slate/cyan halos.
 *    - Laser rungs: Soft translucent cyan-slate bridge.
 *    - Particles & Sparks: Monochromatic slate and cyan dust.
 *    - Zero multi-colored rainbow noise.
 * 
 * 3. Progressive Assembly:
 *    Starts at genesis, weaves helical pairs into place, and conclues in the final moments.
 */
export const DnaHelixCanvas = ({ isFinishing = false, isUnfolding = false }) => {
  const canvasRef = useRef(null);
  const animRef = useRef(null);

  const stateRef = useRef({
    time: 0,
    startTime: 0,
    buildProgress: 0,
    flyers: [],
    sparks: [],
    dust: []
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;

    const width = 760;
    const height = 480;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const cx = width / 2;
    const cy = height / 2;
    const strandLength = 380;
    const helixRadius = 58;
    const tiltAngle = -Math.PI / 6.4; // ~28 degrees diagonal tilt
    const cosTilt = Math.cos(tiltAngle);
    const sinTilt = Math.sin(tiltAngle);
    const perpX = -sinTilt;
    const perpY = cosTilt;

    const totalPairs = 24;

    // Sober entity palette: Ice-cyan and Slate
    const entityTypes = [
      { name: 'class', color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.4)' },
      { name: 'function', color: '#94a3b8', glow: 'rgba(148, 163, 184, 0.35)' },
      { name: 'route', color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.4)' },
      { name: 'table', color: '#cbd5e1', glow: 'rgba(203, 213, 225, 0.35)' }
    ];

    // Background floating wireframe architectural prisms
    const backgroundPrisms = [
      {
        label: 'L1: Entrada & Telas',
        cx: -230, cy: -110, cz: -80,
        w: 120, h: 70, d: 90,
        rotX: 0.35, rotY: 0.4, rotZ: 0.08,
        rotSpeedY: 0.0025,
        color: 'rgba(56, 189, 248, 0.18)'
      },
      {
        label: 'L2: Domínio & Regras',
        cx: 240, cy: -50, cz: -60,
        w: 140, h: 90, d: 110,
        rotX: 0.4, rotY: -0.35, rotZ: -0.12,
        rotSpeedY: -0.002,
        color: 'rgba(148, 163, 184, 0.16)'
      },
      {
        label: 'L3: Dados & Tabelas',
        cx: -210, cy: 120, cz: -90,
        w: 130, h: 65, d: 100,
        rotX: 0.42, rotY: 0.5, rotZ: 0.05,
        rotSpeedY: 0.0018,
        color: 'rgba(100, 116, 139, 0.16)'
      },
      {
        label: 'Git & Histórico',
        cx: 220, cy: 130, cz: -100,
        w: 110, h: 60, d: 80,
        rotX: 0.3, rotY: -0.45, rotZ: 0.1,
        rotSpeedY: -0.0028,
        color: 'rgba(168, 85, 247, 0.18)'
      }
    ];

    // Ambient floating cosmic dust (discreet monochrome)
    const dust = [];
    for (let i = 0; i < 40; i++) {
      dust.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
        size: Math.random() * 1.4 + 0.4,
        alpha: Math.random() * 0.25 + 0.08,
        color: i % 2 === 0 ? '#38bdf8' : '#94a3b8'
      });
    }

    // Generator for incoming graph flyers
    let nextClusterId = 0;
    const createFlyer = (clusterId = null) => {
      const angle = Math.random() * Math.PI * 2;
      const dist = 280 + Math.random() * 120;
      
      const currentFront = Math.max(0.05, Math.min(0.95, stateRef.current.buildProgress));
      const targetPosNorm = (Math.random() * 0.35 + (currentFront - 0.35)) - 0.5;
      const targetAlong = targetPosNorm * strandLength;
      const targetSide = Math.random() > 0.5 ? 1 : -1;
      const targetPerp = targetSide * helixRadius * (0.8 + Math.random() * 0.4);

      const targetX = cx + targetAlong * cosTilt + targetPerp * perpX;
      const targetY = cy + targetAlong * sinTilt + targetPerp * perpY;

      const entity = entityTypes[Math.floor(Math.random() * entityTypes.length)];
      const cid = clusterId !== null ? clusterId : (Math.random() > 0.35 ? ++nextClusterId : null);

      return {
        startX: cx + Math.cos(angle) * dist,
        startY: cy + Math.sin(angle) * dist,
        currentX: cx + Math.cos(angle) * dist,
        currentY: cy + Math.sin(angle) * dist,
        targetX,
        targetY,
        progress: 0,
        speed: 0.016 + Math.random() * 0.018,
        curveBend: (Math.random() - 0.5) * 80,
        size: Math.random() * 1.5 + 2.0,
        color: entity.color,
        glow: entity.glow,
        clusterId: cid
      };
    };

    const flyers = [];
    for (let i = 0; i < 14; i++) {
      flyers.push(createFlyer());
    }

    stateRef.current.dust = dust;
    stateRef.current.flyers = flyers;
    stateRef.current.sparks = [];
    stateRef.current.startTime = Date.now();
    stateRef.current.buildProgress = 0;

    const camDist = 420;

    // Helper: 3D point projection with rotation and perspective
    const project3D = (px, py, pz, rotX, rotY, rotZ, offX, offY, offZ) => {
      // Rotate Y
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const x1 = px * cosY - pz * sinY;
      const z1 = px * sinY + pz * cosY;

      // Rotate X
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const y2 = py * cosX - z1 * sinX;
      const z2 = py * sinX + z1 * cosX;

      // Rotate Z
      const cosZ = Math.cos(rotZ);
      const sinZ = Math.sin(rotZ);
      const x3 = x1 * cosZ - y2 * sinZ;
      const y3 = x1 * sinZ + y2 * cosZ;

      const worldX = x3 + offX;
      const worldY = y3 + offY;
      const worldZ = z2 + offZ;

      const scale = camDist / (camDist + worldZ + 180);
      return {
        x: cx + worldX * scale,
        y: cy + worldY * scale,
        z: worldZ,
        scale
      };
    };

    // Render loop
    const render = () => {
      const t = (Date.now() - stateRef.current.startTime) * 0.001;
      stateRef.current.time = t;

      // Smooth build progress
      if (!isFinishing) {
        stateRef.current.buildProgress = Math.min(0.88, stateRef.current.buildProgress + 0.0028);
      } else {
        stateRef.current.buildProgress = Math.min(1.0, stateRef.current.buildProgress + 0.035);
      }
      const buildP = stateRef.current.buildProgress;

      let u = 0;
      if (isUnfolding) {
        stateRef.current.unfoldProgress = Math.min(1.0, (stateRef.current.unfoldProgress || 0) + 0.035);
        u = stateRef.current.unfoldProgress;
      }

      ctx.clearRect(0, 0, width, height);

      // ========================================================================
      // 1. Render Background Wireframe Glass Prisms (Software Territories)
      // ========================================================================
      backgroundPrisms.forEach((p, pIdx) => {
        // Slow continuous rotation around Y
        const currentRotY = p.rotY + t * p.rotSpeedY;
        const hw = p.w / 2;
        const hh = p.h / 2;
        const hd = p.d / 2;

        // 8 local vertices of the cuboid
        const localVerts = [
          [-hw, -hh, -hd], // 0: bottom back-left
          [ hw, -hh, -hd], // 1: bottom back-right
          [ hw, -hh,  hd], // 2: bottom front-right
          [-hw, -hh,  hd], // 3: bottom front-left
          [-hw,  hh, -hd], // 4: top back-left
          [ hw,  hh, -hd], // 5: top back-right
          [ hw,  hh,  hd], // 6: top front-right
          [-hw,  hh,  hd]  // 7: top front-left
        ];

        // Slight hovering motion on Y
        const hoverY = p.cy + Math.sin(t * 0.8 + pIdx) * 6;

        const projVerts = localVerts.map((v) =>
          project3D(v[0], v[1], v[2], p.rotX, currentRotY, p.rotZ, p.cx, hoverY, p.cz)
        );

        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - u) * 0.75);

        // Faint translucent floor fill
        ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
        ctx.beginPath();
        ctx.moveTo(projVerts[0].x, projVerts[0].y);
        ctx.lineTo(projVerts[1].x, projVerts[1].y);
        ctx.lineTo(projVerts[2].x, projVerts[2].y);
        ctx.lineTo(projVerts[3].x, projVerts[3].y);
        ctx.closePath();
        ctx.fill();

        // Wireframe edges: 12 edges of cuboid
        const edges = [
          // Bottom floor
          [0, 1], [1, 2], [2, 3], [3, 0],
          // Top ceiling
          [4, 5], [5, 6], [6, 7], [7, 4],
          // Vertical pillars
          [0, 4], [1, 5], [2, 6], [3, 7]
        ];

        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.0;

        edges.forEach(([i1, i2]) => {
          ctx.beginPath();
          ctx.moveTo(projVerts[i1].x, projVerts[i1].y);
          ctx.lineTo(projVerts[i2].x, projVerts[i2].y);
          ctx.stroke();
        });

        // Floor blueprint grid lines
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.lineWidth = 0.8;
        ctx.setLineDash([2, 3]);
        
        // Mid-lines across bottom floor
        const midBottom01 = { x: (projVerts[0].x + projVerts[1].x) / 2, y: (projVerts[0].y + projVerts[1].y) / 2 };
        const midBottom32 = { x: (projVerts[3].x + projVerts[2].x) / 2, y: (projVerts[3].y + projVerts[2].y) / 2 };
        ctx.beginPath();
        ctx.moveTo(midBottom01.x, midBottom01.y);
        ctx.lineTo(midBottom32.x, midBottom32.y);
        ctx.stroke();

        const midBottom03 = { x: (projVerts[0].x + projVerts[3].x) / 2, y: (projVerts[0].y + projVerts[3].y) / 2 };
        const midBottom12 = { x: (projVerts[1].x + projVerts[2].x) / 2, y: (projVerts[1].y + projVerts[2].y) / 2 };
        ctx.beginPath();
        ctx.moveTo(midBottom03.x, midBottom03.y);
        ctx.lineTo(midBottom12.x, midBottom12.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Small vertex corner dots
        ctx.fillStyle = '#94a3b8';
        projVerts.forEach((pv) => {
          ctx.beginPath();
          ctx.arc(pv.x, pv.y, 1.2, 0, Math.PI * 2);
          ctx.fill();
        });

        // Discreet label below prism
        ctx.font = '9px monospace';
        ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
        ctx.textAlign = 'center';
        ctx.fillText(p.label, projVerts[3].x, projVerts[3].y + 14);

        ctx.restore();
      });

      // ========================================================================
      // 2. Ambient Background Dust
      // ========================================================================
      dust.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha * (1 - u);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      });

      // ========================================================================
      // 3. Shockwave Pulse on Completion
      // ========================================================================
      if (u > 0) {
        const shockRadius = u * (width * 0.7);
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = Math.max(1, (1 - u) * 3);
        ctx.globalAlpha = Math.max(0, (1 - u) * 0.8);
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(cx, cy, shockRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // ========================================================================
      // 4. Incoming Graph Clusters & Edges in Flight (Active Feeder)
      // ========================================================================
      if (u === 0) {
        for (let i = 0; i < flyers.length; i++) {
          const f = flyers[i];
          f.progress += f.speed;

          const p = f.progress;
          const curveOffset = Math.sin(p * Math.PI) * f.curveBend;
          f.currentX = f.startX + (f.targetX - f.startX) * (p * (2 - p)) + perpX * curveOffset * (1 - p);
          f.currentY = f.startY + (f.targetY - f.startY) * (p * (2 - p)) + perpY * curveOffset * (1 - p);
        }

        // Draw flying dashed edges
        ctx.save();
        for (let i = 0; i < flyers.length; i++) {
          for (let j = i + 1; j < flyers.length; j++) {
            const f1 = flyers[i];
            const f2 = flyers[j];
            if (f1.clusterId !== null && f1.clusterId === f2.clusterId) {
              const dx = f1.currentX - f2.currentX;
              const dy = f1.currentY - f2.currentY;
              const dist = Math.hypot(dx, dy);
              if (dist < 130) {
                const edgeAlpha = (1 - dist / 130) * Math.min(f1.progress, f2.progress) * 0.45;
                ctx.strokeStyle = '#94a3b8';
                ctx.lineWidth = 0.9;
                ctx.setLineDash([2, 4]);
                ctx.globalAlpha = Math.max(0, edgeAlpha);
                ctx.beginPath();
                ctx.moveTo(f1.currentX, f1.currentY);
                ctx.lineTo(f2.currentX, f2.currentY);
                ctx.stroke();
              }
            }
          }
        }
        ctx.setLineDash([]);
        ctx.restore();

        // Draw flyers
        for (let i = flyers.length - 1; i >= 0; i--) {
          const f = flyers[i];
          const p = f.progress;

          // Trail
          ctx.save();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.0;
          ctx.globalAlpha = Math.min(0.35, (1 - p) * 0.5);
          ctx.beginPath();
          ctx.moveTo(f.currentX - (f.targetX - f.startX) * 0.05, f.currentY - (f.targetY - f.startY) * 0.05);
          ctx.lineTo(f.currentX, f.currentY);
          ctx.stroke();

          // Node body
          ctx.fillStyle = f.color;
          ctx.shadowColor = f.glow;
          ctx.shadowBlur = 8;
          ctx.globalAlpha = Math.min(1.0, p * 2.0);
          ctx.beginPath();
          ctx.arc(f.currentX, f.currentY, f.size, 0, Math.PI * 2);
          ctx.fill();

          // Core highlight
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(f.currentX, f.currentY, f.size * 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Arrival spark and recycle
          if (f.progress >= 1.0) {
            stateRef.current.sparks.push({
              x: f.targetX,
              y: f.targetY,
              color: '#38bdf8',
              radius: 1.5,
              maxRadius: 14,
              alpha: 0.9,
              speed: 1.2
            });

            flyers[i] = createFlyer(f.clusterId);
          }
        }
      }

      // ========================================================================
      // 5. Assembly Sparks
      // ========================================================================
      for (let sIdx = stateRef.current.sparks.length - 1; sIdx >= 0; sIdx--) {
        const sp = stateRef.current.sparks[sIdx];
        sp.radius += sp.speed;
        sp.alpha -= 0.05;

        if (sp.alpha <= 0) {
          stateRef.current.sparks.splice(sIdx, 1);
          continue;
        }

        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.0;
        ctx.globalAlpha = Math.max(0, sp.alpha * 0.7);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // ========================================================================
      // 6. Progressive DNA Double-Helix Construction & 3D Rotation (Sober Palette)
      // ========================================================================
      const rotationSpeed = 1.15;
      const currentRadius = helixRadius * (1 + u * 2.8);
      const activeUnits = buildP * totalPairs;

      const itemsToRender = [];
      const strandAPoints = [];
      const strandBPoints = [];

      const isFullyComplete = buildP >= 0.98;
      const completionSurge = isFullyComplete ? Math.sin(t * 4.5) * 0.35 + 0.65 : 0;

      for (let i = 0; i < totalPairs; i++) {
        const pairP = Math.max(0, Math.min(1.0, activeUnits - i));
        if (pairP <= 0) continue;

        const s = i / (totalPairs - 1);
        const normPos = s - 0.5;
        const alongAxis = normPos * strandLength;

        const twistAngle = s * (Math.PI * 3.4) + t * rotationSpeed;

        const perpDispA = Math.cos(twistAngle) * currentRadius;
        const targetXA = alongAxis * cosTilt + perpDispA * perpX;
        const targetYA = alongAxis * sinTilt + perpDispA * perpY + (u * normPos * 100);
        const zA = Math.sin(twistAngle) * currentRadius;

        const perpDispB = Math.cos(twistAngle + Math.PI) * currentRadius;
        const targetXB = alongAxis * cosTilt + perpDispB * perpX;
        const targetYB = alongAxis * sinTilt + perpDispB * perpY + (u * normPos * 100);
        const zB = Math.sin(twistAngle + Math.PI) * currentRadius;

        const flyOffset = (1 - pairP) * 32;
        const xA = targetXA + perpX * flyOffset;
        const yA = targetYA + perpY * flyOffset;
        const xB = targetXB - perpX * flyOffset;
        const yB = targetYB - perpY * flyOffset;

        const scaleA = camDist / (camDist + zA);
        const scaleB = camDist / (camDist + zB);

        const projXA = cx + xA * scaleA;
        const projYA = cy + yA * scaleA;
        const projXB = cx + xB * scaleB;
        const projYB = cy + yB * scaleB;

        const isCurrentlyForming = pairP > 0 && pairP < 0.95;
        const nodeAlpha = Math.min(1.0, pairP * 1.8);

        strandAPoints.push({ x: projXA, y: projYA, z: zA, alpha: nodeAlpha });
        strandBPoints.push({ x: projXB, y: projYB, z: zB, alpha: nodeAlpha });

        const pulseCycle = (t * 1.6 + s * 3.2) % (Math.PI * 2);
        const pulseGlow = Math.max(0, Math.sin(pulseCycle)) * 0.35 + completionSurge * 0.4;

        itemsToRender.push({
          pairIndex: i,
          s,
          midZ: (zA + zB) / 2,
          pairP,
          isCurrentlyForming,
          pulseGlow,
          nodeA: {
            x: projXA,
            y: projYA,
            z: zA,
            scale: scaleA,
            alpha: nodeAlpha * (1 - u * 0.7),
            color: '#38bdf8',
            glow: 'rgba(56, 189, 248, 0.4)'
          },
          nodeB: {
            x: projXB,
            y: projYB,
            z: zB,
            scale: scaleB,
            alpha: nodeAlpha * (1 - u * 0.7),
            color: '#cbd5e1',
            glow: 'rgba(203, 213, 225, 0.35)'
          }
        });
      }

      // Draw Backbone Ribbons (Ice-Cyan & Slate Silver)
      const drawGrowingBackbone = (points, strokeColor, shadowColor) => {
        if (points.length < 2) return;
        ctx.save();
        ctx.strokeStyle = strokeColor;
        ctx.shadowColor = shadowColor;
        ctx.shadowBlur = 10 + completionSurge * 10;
        ctx.lineWidth = 1.4 + completionSurge * 1.0;

        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
          ctx.lineTo(points[i].x, points[i].y);
        }
        ctx.stroke();

        // Tip synthesis spark
        if (!isFullyComplete && points.length > 0) {
          const tip = points[points.length - 1];
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = strokeColor;
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, 3.0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };

      drawGrowingBackbone(strandAPoints, '#38bdf8', 'rgba(56, 189, 248, 0.45)');
      drawGrowingBackbone(strandBPoints, '#cbd5e1', 'rgba(203, 213, 225, 0.35)');

      // Sort by Z for realistic depth
      itemsToRender.sort((a, b) => a.midZ - b.midZ);

      // Render Rungs and Helix Nodes
      itemsToRender.forEach((item) => {
        const { nodeA, nodeB, pairP, isCurrentlyForming, pulseGlow } = item;

        // Laser Rung (Ice-cyan to Slate)
        if (pairP > 0.1) {
          const rungProgress = Math.min(1.0, pairP * 1.5);
          const midX = (nodeA.x + nodeB.x) / 2;
          const midY = (nodeA.y + nodeB.y) / 2;

          const endAX = midX + (nodeA.x - midX) * rungProgress;
          const endAY = midY + (nodeA.y - midY) * rungProgress;
          const endBX = midX + (nodeB.x - midX) * rungProgress;
          const endBY = midY + (nodeB.y - midY) * rungProgress;

          const grad = ctx.createLinearGradient(endAX, endAY, endBX, endBY);
          grad.addColorStop(0, '#38bdf8');
          grad.addColorStop(0.5, 'rgba(148, 163, 184, 0.8)');
          grad.addColorStop(1, '#cbd5e1');

          const avgScale = (nodeA.scale + nodeB.scale) / 2;
          const rungAlpha = Math.min(1.0, pairP * 1.5) * (1 - u * 0.85);

          ctx.save();
          ctx.strokeStyle = grad;
          ctx.lineWidth = Math.max(1.0, (1.6 + pulseGlow * 1.4) * avgScale);
          ctx.globalAlpha = Math.max(0.12, rungAlpha);
          ctx.beginPath();
          ctx.moveTo(endAX, endAY);
          ctx.lineTo(endBX, endBY);
          ctx.stroke();

          // Traveling photon packet across completed rungs
          if (pairP >= 0.9) {
            const photonProgress = ((t * 1.8 + item.pairIndex * 0.25) % 1);
            const photonX = nodeA.x + (nodeB.x - nodeA.x) * photonProgress;
            const photonY = nodeA.y + (nodeB.y - nodeA.y) * photonProgress;

            ctx.fillStyle = '#ffffff';
            ctx.shadowColor = '#38bdf8';
            ctx.shadowBlur = 10;
            ctx.globalAlpha = Math.max(0.2, rungAlpha);
            ctx.beginPath();
            ctx.arc(photonX, photonY, Math.max(1.0, (2.0 + pulseGlow) * avgScale), 0, Math.PI * 2);
            ctx.fill();
          }

          if (isCurrentlyForming) {
            ctx.fillStyle = '#ffffff';
            ctx.shadowColor = '#38bdf8';
            ctx.shadowBlur = 14;
            ctx.globalAlpha = 0.9;
            ctx.beginPath();
            ctx.arc(midX, midY, 3.0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // Helix Nodes (Strand A and Strand B)
        [nodeA, nodeB].forEach((node) => {
          if (node.alpha <= 0.02) return;

          const depthAlpha = Math.max(0.25, Math.min(1.0, (node.scale - 0.65) * 1.8)) * node.alpha;
          const radius = Math.max(2.2, 4.8 * node.scale * (1 + u * 1.5 + completionSurge * 0.15));

          ctx.save();
          ctx.globalAlpha = depthAlpha;
          ctx.shadowColor = node.color;
          ctx.shadowBlur = (node.scale > 1.0 ? 12 : 6) + pulseGlow * 10;

          // Glowing orbital ring
          ctx.strokeStyle = node.color;
          ctx.lineWidth = 1.3 + pulseGlow * 0.8;
          ctx.beginPath();
          ctx.arc(node.x, node.y, radius + 1.8, 0, Math.PI * 2);
          ctx.stroke();

          // Solid node core
          ctx.fillStyle = node.color;
          ctx.beginPath();
          ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
          ctx.fill();

          // Specular highlight
          if (node.scale > 1.0) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(node.x - radius * 0.3, node.y - radius * 0.3, radius * 0.35, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        });
      });

      animRef.current = requestAnimationFrame(render);
    };

    animRef.current = requestAnimationFrame(render);

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isFinishing, isUnfolding]);

  return (
    <canvas
      ref={canvasRef}
      className="max-w-full max-h-full block transition-opacity duration-500"
      style={{ filter: 'drop-shadow(0 0 35px rgba(56, 189, 248, 0.08))' }}
    />
  );
};
