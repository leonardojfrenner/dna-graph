import React, { useEffect, useRef } from 'react';

/**
 * DnaHelixCanvas - Progressive 3D DNA Construction & Graph Ingestion Engine
 * 
 * Choreography:
 * 1. Genesis (0%): Starts with deep dark cosmos. Zero DNA on screen.
 * 2. Progressive Assembly: Clusters of graph nodes & edges fly in from space to the active construction front.
 *    Base pairs lock in one by one, with laser rungs snapping and helical backbones extruding forward in 3D.
 * 3. Continuous 3D Rotation: The developing helix continuously rotates around its longitudinal axis as it grows.
 * 4. Final Completion ("só concluir poucos segundos antes de terminar"):
 *    When isFinishing triggers, the remaining pairs snap in swiftly, reaching 100% complete.
 *    A full-length luminous energy surge sweeps through the complete DNA before Big Bang unfolding.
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

    const width = 600;
    const height = 400;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const cx = width / 2;
    const cy = height / 2;
    const strandLength = 360;
    const helixRadius = 58;
    const tiltAngle = -Math.PI / 6.4; // ~28 degrees diagonal tilt
    const cosTilt = Math.cos(tiltAngle);
    const sinTilt = Math.sin(tiltAngle);
    const perpX = -sinTilt;
    const perpY = cosTilt;

    const totalPairs = 24;

    // Node entity palettes matching DNA Graph semantics
    const entityTypes = [
      { name: 'class', color: '#38bdf8', glow: '#0284c7' },
      { name: 'function', color: '#34d399', glow: '#059669' },
      { name: 'route', color: '#c084fc', glow: '#9333ea' },
      { name: 'table', color: '#fbbf24', glow: '#d97706' }
    ];

    // Ambient floating cosmic dust
    const dust = [];
    for (let i = 0; i < 35; i++) {
      dust.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        size: Math.random() * 1.5 + 0.5,
        alpha: Math.random() * 0.3 + 0.1,
        color: entityTypes[i % entityTypes.length].color
      });
    }

    // Generator for incoming graph flyers targeting the active construction zone
    let nextClusterId = 0;
    const createFlyer = (clusterId = null) => {
      const angle = Math.random() * Math.PI * 2;
      const dist = 270 + Math.random() * 120;
      
      // Target around the current construction front or slightly behind it
      const currentFront = Math.max(0.05, Math.min(0.95, stateRef.current.buildProgress));
      const targetPosNorm = (Math.random() * 0.35 + (currentFront - 0.35)) - 0.5; // centered around front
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
        speed: 0.012 + Math.random() * 0.018,
        size: Math.random() * 1.8 + 2.8,
        color: entity.color,
        glow: entity.glow,
        clusterId: cid,
        curveBend: (Math.random() - 0.5) * 70
      };
    };

    // Initialize initial swarm of flyers launching from space
    const flyers = [];
    for (let k = 0; k < 18; k++) {
      const cluster = Math.floor(k / 2);
      const f = createFlyer(cluster);
      f.progress = Math.random() * 0.7;
      flyers.push(f);
    }

    stateRef.current.dust = dust;
    stateRef.current.flyers = flyers;
    stateRef.current.sparks = [];
    stateRef.current.buildProgress = 0.0;
    stateRef.current.startTime = performance.now();

    let isRunning = true;
    const camDist = 380;

    const render = () => {
      if (!isRunning) return;

      stateRef.current.time += 0.024;
      const t = stateRef.current.time;
      const elapsedSec = (performance.now() - stateRef.current.startTime) / 1000;

      // Dynamic Construction Progress:
      // While running, build up to ~85% (starts with 0 base pairs).
      // When isFinishing is triggered, smoothly drives to 100% in the final seconds!
      let targetProgress;
      if (isFinishing) {
        targetProgress = 1.0;
      } else {
        // Progressive ramp: reaching ~85% around 2.4 seconds
        targetProgress = Math.min(0.86, elapsedSec * 0.36);
      }

      // Smooth progression interpolation
      const progressLerp = isFinishing ? 0.065 : 0.045;
      stateRef.current.buildProgress += (targetProgress - stateRef.current.buildProgress) * progressLerp;
      const buildP = stateRef.current.buildProgress;

      // Unfolding explosion progress on completion
      let u = 0;
      if (isUnfolding) {
        stateRef.current.unfoldProgress = Math.min(1.0, (stateRef.current.unfoldProgress || 0) + 0.035);
        u = stateRef.current.unfoldProgress;
      }

      ctx.clearRect(0, 0, width, height);

      // 1. Ambient Background Dust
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

      // 2. Unfolding Shockwave Rings (Big Bang transition)
      if (u > 0) {
        const shockRadius = u * (width * 0.75);
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = Math.max(1, (1 - u) * 4);
        ctx.globalAlpha = Math.max(0, (1 - u) * 0.85);
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 25;
        ctx.beginPath();
        ctx.arc(cx, cy, shockRadius, 0, Math.PI * 2);
        ctx.stroke();

        if (u > 0.12) {
          const u2 = (u - 0.12) / 0.88;
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = Math.max(1, (1 - u2) * 3);
          ctx.globalAlpha = Math.max(0, (1 - u2) * 0.75);
          ctx.shadowColor = '#c084fc';
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.arc(cx, cy, u2 * (width * 0.58), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Incoming Graph Clusters & Edges in Flight (Active Construction Feeder)
      if (u === 0) {
        // Update flyer positions along curved trajectories
        for (let i = 0; i < flyers.length; i++) {
          const f = flyers[i];
          f.progress += f.speed;

          const p = f.progress;
          const curveOffset = Math.sin(p * Math.PI) * f.curveBend;
          f.currentX = f.startX + (f.targetX - f.startX) * (p * (2 - p)) + perpX * curveOffset * (1 - p);
          f.currentY = f.startY + (f.targetY - f.startY) * (p * (2 - p)) + perpY * curveOffset * (1 - p);
        }

        // Draw flying graph edges between nodes sharing cluster IDs
        ctx.save();
        for (let i = 0; i < flyers.length; i++) {
          for (let j = i + 1; j < flyers.length; j++) {
            const f1 = flyers[i];
            const f2 = flyers[j];
            if (f1.clusterId !== null && f1.clusterId === f2.clusterId) {
              const dx = f1.currentX - f2.currentX;
              const dy = f1.currentY - f2.currentY;
              const dist = Math.hypot(dx, dy);
              if (dist < 140) {
                const edgeAlpha = (1 - dist / 140) * Math.min(f1.progress, f2.progress) * 0.55;
                ctx.strokeStyle = f1.color;
                ctx.lineWidth = 1.0;
                ctx.setLineDash([3, 4]);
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

        // Draw flyers, trails and handle arrival docking
        for (let i = flyers.length - 1; i >= 0; i--) {
          const f = flyers[i];
          const p = f.progress;

          // Trail
          ctx.save();
          ctx.strokeStyle = f.color;
          ctx.lineWidth = 1.2;
          ctx.globalAlpha = Math.min(0.5, (1 - p) * 0.6);
          ctx.beginPath();
          ctx.moveTo(f.currentX - (f.targetX - f.startX) * 0.06, f.currentY - (f.targetY - f.startY) * 0.06);
          ctx.lineTo(f.currentX, f.currentY);
          ctx.stroke();

          // Node body
          ctx.fillStyle = f.color;
          ctx.shadowColor = f.glow;
          ctx.shadowBlur = 10;
          ctx.globalAlpha = Math.min(1.0, p * 2.2);
          ctx.beginPath();
          ctx.arc(f.currentX, f.currentY, f.size, 0, Math.PI * 2);
          ctx.fill();

          // Core highlight
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(f.currentX, f.currentY, f.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Docking arrival: spark at docking point and recycle flyer
          if (f.progress >= 1.0) {
            stateRef.current.sparks.push({
              x: f.targetX,
              y: f.targetY,
              color: f.color,
              radius: 2,
              maxRadius: 16 + Math.random() * 8,
              alpha: 1.0,
              speed: 1.4
            });

            flyers[i] = createFlyer(f.clusterId);
          }
        }
      }

      // 4. Assembly Sparks rendering and updates
      for (let sIdx = stateRef.current.sparks.length - 1; sIdx >= 0; sIdx--) {
        const sp = stateRef.current.sparks[sIdx];
        sp.radius += sp.speed;
        sp.alpha -= 0.045;

        if (sp.alpha <= 0) {
          stateRef.current.sparks.splice(sIdx, 1);
          continue;
        }

        ctx.save();
        ctx.strokeStyle = sp.color;
        ctx.lineWidth = 1.4;
        ctx.globalAlpha = Math.max(0, sp.alpha * 0.85);
        ctx.shadowColor = sp.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = Math.max(0, sp.alpha);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, Math.max(1, (1 - sp.radius / sp.maxRadius) * 3), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 5. Progressive DNA Double-Helix Construction & 3D Rotation
      // As buildP advances from 0 to 1, pairs emerge, rungs snap, and ribbons weave forward
      const rotationSpeed = 1.15;
      const currentRadius = helixRadius * (1 + u * 3.2);

      // Active pairs to construct based on buildProgress
      const activeUnits = buildP * totalPairs;

      const itemsToRender = [];
      const strandAPoints = [];
      const strandBPoints = [];

      // Check if 100% completed: ignite compilation surge wave
      const isFullyComplete = buildP >= 0.98;
      const completionSurge = isFullyComplete ? Math.sin(t * 5.0) * 0.4 + 0.6 : 0;

      for (let i = 0; i < totalPairs; i++) {
        // How much of pair i is built: [0, 1]
        const pairP = Math.max(0, Math.min(1.0, activeUnits - i));
        if (pairP <= 0) continue; // Not yet built!

        const s = i / (totalPairs - 1); // 0 to 1 along the strand
        const normPos = s - 0.5; // -0.5 to 0.5
        const alongAxis = normPos * strandLength;

        // Dynamic 3D twist angle with perpetual rotation
        const twistAngle = s * (Math.PI * 3.4) + t * rotationSpeed;

        // Target positions in 3D
        const perpDispA = Math.cos(twistAngle) * currentRadius;
        const targetXA = alongAxis * cosTilt + perpDispA * perpX;
        const targetYA = alongAxis * sinTilt + perpDispA * perpY + (u * normPos * 110);
        const zA = Math.sin(twistAngle) * currentRadius;

        const perpDispB = Math.cos(twistAngle + Math.PI) * currentRadius;
        const targetXB = alongAxis * cosTilt + perpDispB * perpX;
        const targetYB = alongAxis * sinTilt + perpDispB * perpY + (u * normPos * 110);
        const zB = Math.sin(twistAngle + Math.PI) * currentRadius;

        // Arrival interpolation for actively forming pair (pairP < 1)
        // Nodes fly into position from outer radial offset
        const flyOffset = (1 - pairP) * 35;
        const xA = targetXA + perpX * flyOffset;
        const yA = targetYA + perpY * flyOffset;
        const xB = targetXB - perpX * flyOffset;
        const yB = targetYB - perpY * flyOffset;

        // 3D Perspective Projection
        const scaleA = camDist / (camDist + zA);
        const scaleB = camDist / (camDist + zB);

        const projXA = cx + xA * scaleA;
        const projYA = cy + yA * scaleA;
        const projXB = cx + xB * scaleB;
        const projYB = cy + yB * scaleB;

        const isCurrentlyForming = pairP > 0 && pairP < 0.95;
        const nodeAlpha = Math.min(1.0, pairP * 1.8);

        strandAPoints.push({ x: projXA, y: projYA, z: zA, alpha: nodeAlpha, s });
        strandBPoints.push({ x: projXB, y: projYB, z: zB, alpha: nodeAlpha, s });

        // Energy pulse passing through constructed pairs
        const pulseCycle = (t * 1.6 + s * 3.5) % (Math.PI * 2);
        const pulseGlow = Math.max(0, Math.sin(pulseCycle)) * 0.45 + completionSurge * 0.5;

        // Entity palettes
        const themeA = entityTypes[i % entityTypes.length];
        const themeB = entityTypes[(i + 2) % entityTypes.length];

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
            color: themeA.color,
            glow: themeA.glow
          },
          nodeB: {
            x: projXB,
            y: projYB,
            z: zB,
            scale: scaleB,
            alpha: nodeAlpha * (1 - u * 0.7),
            color: themeB.color,
            glow: themeB.glow
          }
        });
      }

      // 6. Draw Helical Backbone Ribbons (Connecting constructed pairs in 3D)
      const drawGrowingBackbone = (points, color, glow) => {
        if (points.length < 2) return;
        ctx.save();
        ctx.strokeStyle = color;
        ctx.shadowColor = glow;
        ctx.shadowBlur = 12 + completionSurge * 14;
        ctx.lineWidth = 1.6 + completionSurge * 1.2;

        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
          ctx.lineTo(points[i].x, points[i].y);
        }
        ctx.stroke();

        // Tip "welding/synthesis head" spark at the leading edge of construction
        if (!isFullyComplete && points.length > 0) {
          const tip = points[points.length - 1];
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = color;
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };

      drawGrowingBackbone(strandAPoints, '#38bdf8', '#0284c7');
      drawGrowingBackbone(strandBPoints, '#34d399', '#059669');

      // 7. Sort by Z for realistic 3D depth rendering
      itemsToRender.sort((a, b) => a.midZ - b.midZ);

      // 8. Render Rungs (Laser Edges) and Helix Nodes
      itemsToRender.forEach((item) => {
        const { nodeA, nodeB, pairP, isCurrentlyForming, pulseGlow } = item;

        // 8.1. Connecting Laser Rung
        if (pairP > 0.1) {
          const rungProgress = Math.min(1.0, pairP * 1.5);
          const midX = (nodeA.x + nodeB.x) / 2;
          const midY = (nodeA.y + nodeB.y) / 2;

          const endAX = midX + (nodeA.x - midX) * rungProgress;
          const endAY = midY + (nodeA.y - midY) * rungProgress;
          const endBX = midX + (nodeB.x - midX) * rungProgress;
          const endBY = midY + (nodeB.y - midY) * rungProgress;

          const grad = ctx.createLinearGradient(endAX, endAY, endBX, endBY);
          grad.addColorStop(0, nodeA.color);
          grad.addColorStop(0.5, '#c084fc');
          grad.addColorStop(1, nodeB.color);

          const avgScale = (nodeA.scale + nodeB.scale) / 2;
          const rungAlpha = Math.min(1.0, pairP * 1.6) * (1 - u * 0.85);

          ctx.save();
          ctx.strokeStyle = grad;
          ctx.lineWidth = Math.max(1.0, (2.0 + pulseGlow * 1.8) * avgScale);
          ctx.globalAlpha = Math.max(0.15, rungAlpha);
          ctx.beginPath();
          ctx.moveTo(endAX, endAY);
          ctx.lineTo(endBX, endBY);
          ctx.stroke();

          // Traveling photon packet across completed rungs
          if (pairP >= 0.9) {
            const photonProgress = ((t * 2.0 + item.pairIndex * 0.28) % 1);
            const photonX = nodeA.x + (nodeB.x - nodeA.x) * photonProgress;
            const photonY = nodeA.y + (nodeB.y - nodeA.y) * photonProgress;

            ctx.fillStyle = '#ffffff';
            ctx.shadowColor = '#c084fc';
            ctx.shadowBlur = 12;
            ctx.globalAlpha = Math.max(0.2, rungAlpha);
            ctx.beginPath();
            ctx.arc(photonX, photonY, Math.max(1.2, (2.4 + pulseGlow) * avgScale), 0, Math.PI * 2);
            ctx.fill();
          }

          // Construction Snap Spark at center of newly forming rungs
          if (isCurrentlyForming) {
            ctx.fillStyle = '#ffffff';
            ctx.shadowColor = '#38bdf8';
            ctx.shadowBlur = 20;
            ctx.globalAlpha = 1.0;
            ctx.beginPath();
            ctx.arc(midX, midY, 3.8, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // 8.2. Helix Nodes (Strand A and Strand B)
        [nodeA, nodeB].forEach((node) => {
          if (node.alpha <= 0.02) return;

          const depthAlpha = Math.max(0.25, Math.min(1.0, (node.scale - 0.65) * 1.8)) * node.alpha;
          const radius = Math.max(2.4, 5.2 * node.scale * (1 + u * 1.6 + completionSurge * 0.2));

          ctx.save();
          ctx.globalAlpha = depthAlpha;
          ctx.shadowColor = node.color;
          ctx.shadowBlur = (node.scale > 1.0 ? 16 : 8) + pulseGlow * 14;

          // Glowing orbital ring
          ctx.strokeStyle = node.color;
          ctx.lineWidth = 1.6 + pulseGlow;
          ctx.beginPath();
          ctx.arc(node.x, node.y, radius + 2.0, 0, Math.PI * 2);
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
      isRunning = false;
      if (animRef.current) {
        cancelAnimationFrame(animRef.current);
      }
    };
  }, [isFinishing, isUnfolding]);

  return (
    <div className="relative flex items-center justify-center pointer-events-none">
      <canvas
        ref={canvasRef}
        style={{ width: '600px', height: '400px' }}
        className="block"
      />
    </div>
  );
};


