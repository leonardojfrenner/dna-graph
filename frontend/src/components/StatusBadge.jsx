import React from 'react';
import { CheckCircle2, Clock, Circle, AlertTriangle } from 'lucide-react';

const STATUS_CONFIG = {
  completed: {
    label: 'Concluído',
    symbol: '✓',
    icon: CheckCircle2,
    bg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20',
    dot: 'bg-emerald-400',
  },
  in_progress: {
    label: 'Em andamento',
    symbol: '◐',
    icon: Clock,
    bg: 'bg-amber-500/10 text-amber-400 border-amber-500/20 hover:bg-amber-500/20',
    dot: 'bg-amber-400',
  },
  pending: {
    label: 'Pendente',
    symbol: '○',
    icon: Circle,
    bg: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20 hover:bg-indigo-500/20',
    dot: 'bg-indigo-400',
  },
  blocked: {
    label: 'Bloqueado',
    symbol: '!',
    icon: AlertTriangle,
    bg: 'bg-rose-500/10 text-rose-400 border-rose-500/20 hover:bg-rose-500/20',
    dot: 'bg-rose-400',
  },
};

export const StatusBadge = ({ status, showSymbolOnly = false, className = '' }) => {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
  const Icon = config.icon;

  if (showSymbolOnly) {
    return (
      <span className={`inline-flex items-center justify-center font-mono font-bold px-2 py-0.5 rounded text-xs border ${config.bg} ${className}`}>
        {config.symbol} {config.label}
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${config.bg} ${className}`}>
      <Icon className="w-3.5 h-3.5" />
      <span>{config.label}</span>
    </span>
  );
};
