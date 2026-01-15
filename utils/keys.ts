import { useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

type KeyHandler = () => void;

interface KeyBinding {
  key: string;
  ctrl?: boolean;
  meta?: boolean;
  shift?: boolean;
  alt?: boolean;
  handler: KeyHandler;
}

interface KeySequence {
  keys: string[];
  handler: KeyHandler;
}

class KeyManager {
  private bindings: Map<string, KeyBinding> = new Map();
  private sequences: KeySequence[] = [];
  private sequenceBuffer: string[] = [];
  private sequenceTimeout: number | null = null;
  private readonly SEQUENCE_DELAY = 500;

  register(binding: KeyBinding): () => void {
    const combo = this.buildCombo(binding);
    this.bindings.set(combo, binding);
    return () => this.bindings.delete(combo);
  }

  registerSequence(sequence: KeySequence): () => void {
    this.sequences.push(sequence);
    return () => {
      const idx = this.sequences.indexOf(sequence);
      if (idx > -1) this.sequences.splice(idx, 1);
    };
  }

  handleKeyDown(e: KeyboardEvent): void {
    if (e.key.length === 1 && this.sequenceBuffer.length > 0) {
      const sequenceKey = e.key.toLowerCase();
      const fullSequence = [...this.sequenceBuffer, sequenceKey];

      for (const seq of this.sequences) {
        const seqKeys = seq.keys.map((k) => k.toLowerCase());
        if (this.arraysEqual(fullSequence, seqKeys)) {
          e.preventDefault();
          e.stopPropagation();
          this.sequenceBuffer = [];
          seq.handler();
          return;
        }
      }

      if (this.sequenceTimeout) {
        clearTimeout(this.sequenceTimeout);
      }
      this.sequenceTimeout = window.setTimeout(() => {
        this.sequenceBuffer = [];
      }, this.SEQUENCE_DELAY);

      this.sequenceBuffer.push(sequenceKey);
      return;
    }

    this.sequenceBuffer = [];

    const combo = this.buildComboFromEvent(e);
    const binding = this.bindings.get(combo);

    if (binding) {
      e.preventDefault();
      e.stopPropagation();
      binding.handler();
    }
  }

  private buildCombo(binding: KeyBinding): string {
    const parts: string[] = [];
    if (binding.ctrl) parts.push('ctrl');
    if (binding.meta) parts.push('meta');
    if (binding.shift) parts.push('shift');
    if (binding.alt) parts.push('alt');
    parts.push(binding.key.toLowerCase());
    return parts.join('+');
  }

  private buildComboFromEvent(e: KeyboardEvent): string {
    const parts: string[] = [];
    if (e.ctrlKey) parts.push('ctrl');
    if (e.metaKey) parts.push('meta');
    if (e.shiftKey) parts.push('shift');
    if (e.altKey) parts.push('alt');
    parts.push(e.key.toLowerCase());
    return parts.join('+');
  }

  private arraysEqual<T>(a: T[], b: T[]): boolean {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }

  destroy(): void {
    this.bindings.clear();
    this.sequences = [];
    this.sequenceBuffer = [];
    if (this.sequenceTimeout) {
      clearTimeout(this.sequenceTimeout);
    }
  }
}

const keyManager = new KeyManager();

export function useGlobalKeys(): void {
  const navigate = useNavigate();

  useEffect(() => {
    const unregisterBindings = [
      keyManager.register({
        key: '/',
        handler: () => {
          const searchInput = document.querySelector<HTMLInputElement>('input[type="text"], input[placeholder*="Search"]');
          searchInput?.focus();
          searchInput?.select();
        },
      }),
      keyManager.register({
        key: '?',
        shift: true,
        handler: () => {
          document.dispatchEvent(new CustomEvent('open-shortcuts'));
        },
      }),
      keyManager.registerSequence({
        keys: ['g', 'd'],
        handler: () => navigate('/'),
      }),
      keyManager.registerSequence({
        keys: ['g', 'u'],
        handler: () => navigate('/uploads'),
      }),
    ];

    const handleKeyDown = (e: KeyboardEvent) => keyManager.handleKeyDown(e);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      unregisterBindings.forEach((unregister) => unregister());
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [navigate]);
}

export function openShortcuts(): void {
  document.dispatchEvent(new CustomEvent('open-shortcuts'));
}

export function openFeedback(): void {
  document.dispatchEvent(new CustomEvent('open-feedback'));
}

export function openSystemStatus(): void {
  document.dispatchEvent(new CustomEvent('open-system-status'));
}

export default keyManager;
