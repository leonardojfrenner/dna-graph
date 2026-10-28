import React, { useState, useEffect, useRef } from 'react';
import { DnaHelixCanvas } from './DnaHelixCanvas';

/**
 * ProcessingModal - In-Environment DNA Synthesis Screen
 * - Progressive DNA Construction: Starts empty, watches graphs fly in and weave the DNA.
 * - Final Completion: Concludes the DNA assembly only in the final moments before transition.
 * - Cycling developer status texts: smoothly cycles so it never feels frozen on long scans.
 * - Clean text-only footer: NO borders, NO backgrounds, NO boxes.
 * - Radial Big Bang transition unfolding into the 3D graph upon completion.
 */
export const ProcessingModal = ({ isOpen }) => {
  const [step, setStep] = useState(1);
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isFinishing, setIsFinishing] = useState(false);
  const [isUnfolding, setIsUnfolding] = useState(false);

  const startTimeRef = useRef(0);
  const finishTimeoutRef = useRef(null);
  const intervalRef = useRef(null);

  useEffect(() => {
    // Clear any pending timeouts / intervals
    if (finishTimeoutRef.current) {
      clearTimeout(finishTimeoutRef.current);
      finishTimeoutRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (isOpen) {
      startTimeRef.current = Date.now();
      setShouldRender(true);
      setIsFinishing(false);
      setIsUnfolding(false);
      setStep(1);

      // Smoothly cycle through developer status messages every 2.2s
      intervalRef.current = setInterval(() => {
        setStep((prev) => prev + 1);
      }, 2200);
    } else if (startTimeRef.current > 0) {
      // Backend has finished: ensure progressive construction finishes in the final seconds
      const elapsed = Date.now() - startTimeRef.current;
      const minBuildDuration = 2200; // Minimum time to watch the build
      const delayBeforeFinishing = Math.max(0, minBuildDuration - elapsed);

      // 1. Trigger the final completion phase (locks final pairs to 100% and fires compilation surge)
      finishTimeoutRef.current = setTimeout(() => {
        setIsFinishing(true);

        // 2. Allow 1.1s for the completed DNA to glow and spin in full glory
        finishTimeoutRef.current = setTimeout(() => {
          setIsUnfolding(true);

          // 3. Radial Big Bang shockwave into the 3D graph
          finishTimeoutRef.current = setTimeout(() => {
            setShouldRender(false);
            setIsFinishing(false);
            setIsUnfolding(false);
            startTimeRef.current = 0;
          }, 650);
        }, 1100);
      }, delayBeforeFinishing);
    } else {
      setShouldRender(false);
    }

    return () => {
      if (finishTimeoutRef.current) clearTimeout(finishTimeoutRef.current);
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isOpen]);

  if (!shouldRender) return null;

  const statusTexts = [
    'Descobrindo entidades e iniciando síntese do DNA...',
    'Lendo arquivos do repositório e extraindo símbolos...',
    'Extraindo AST de classes, métodos e rotas...',
    'Mapeando fluxo de dados e acoplamento temporal...',
    'Sintetizando territórios, pontes e conexões...'
  ];

  let currentText = statusTexts[(step - 1) % statusTexts.length];
  if (isUnfolding) {
    currentText = 'Genoma sintetizado! Desdobrando topologia no espaço 3D...';
  } else if (isFinishing) {
    currentText = 'Genoma sintetizado com sucesso! Estruturando topologia...';
  }

  return (
    <div
      className={`fixed inset-0 z-40 bg-[#030712] flex flex-col items-center justify-center transition-all duration-700 pointer-events-none select-none ${
        isUnfolding ? 'opacity-0 scale-105' : 'opacity-100 scale-100'
      }`}
    >
      {/* Centered, Inclined 3D DNA Canvas with Progressive Construction */}
      <div className="relative flex items-center justify-center">
        <DnaHelixCanvas isFinishing={isFinishing} isUnfolding={isUnfolding} />
      </div>

      {/* Clean Text-Only Footer (NO borders, NO backgrounds, NO boxes) */}
      <div className="absolute bottom-12 left-0 right-0 z-50 text-center pointer-events-none px-4">
        <p className="font-mono text-xs sm:text-sm text-slate-400 tracking-widest font-normal uppercase opacity-85 transition-opacity duration-300">
          {currentText}
        </p>
      </div>
    </div>
  );
};

