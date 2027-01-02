import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Loader2 } from 'lucide-react';

const TRANSITION_MS = 200;

function normalizeValue(value) {
  return value === null || value === undefined ? '' : String(value);
}

export default function Select({
  id,
  value = '',
  onChange,
  options = [],
  labelledBy,
  ariaLabel,
  placeholder = 'Select an option',
  emptyLabel = 'No options available',
  loading = false,
  disabled = false,
  className = '',
  panelClassName = '',
  minMenuWidth = 160,
}) {
  const generatedId = useId().replace(/:/g, '');
  const baseId = id || `select-${generatedId}`;
  const listboxId = `${baseId}-listbox`;

  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const optionRefs = useRef(new Map());

  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [position, setPosition] = useState(null);

  const normalized = normalizeValue(value);
  const selectedIndex = useMemo(
    () => options.findIndex((option) => normalizeValue(option.value) === normalized),
    [options, normalized],
  );
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null;

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const width = Math.min(Math.max(rect.width, minMenuWidth), viewportWidth - 16);
    const left = Math.min(Math.max(8, rect.left), Math.max(8, viewportWidth - width - 8));
    const spaceBelow = viewportHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const placeAbove = spaceBelow < 180 && spaceAbove > spaceBelow;
    const available = placeAbove ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(140, Math.min(300, available));

    setPosition({
      left,
      width,
      maxHeight,
      ...(placeAbove
        ? { bottom: viewportHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
    });
  }, [minMenuWidth]);

  // Keep the panel mounted briefly so the closing transition can play.
  useEffect(() => {
    if (open) {
      setMounted(true);
      return undefined;
    }
    if (!mounted) return undefined;
    const timer = setTimeout(() => setMounted(false), TRANSITION_MS);
    return () => clearTimeout(timer);
  }, [open, mounted]);

  useEffect(() => {
    if (!mounted) {
      setVisible(false);
      return undefined;
    }
    if (!open) {
      setVisible(false);
      return undefined;
    }
    const frame = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(frame);
  }, [mounted, open]);

  useLayoutEffect(() => {
    if (!mounted) return;
    updatePosition();
  }, [mounted, updatePosition]);

  useEffect(() => {
    if (!open) return undefined;
    const handleViewportChange = () => updatePosition();
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);
    return () => {
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutsidePointer = (event) => {
      if (rootRef.current?.contains(event.target)) return;
      if (panelRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    const handleEscape = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      triggerRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener('pointerdown', handleOutsidePointer, true);
    document.addEventListener('touchstart', handleOutsidePointer, true);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointer, true);
      document.removeEventListener('touchstart', handleOutsidePointer, true);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const node = optionRefs.current.get(activeIndex);
    node?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  const enabledIndexFrom = useCallback((start, direction) => {
    if (!options.length) return -1;
    let next = start;
    for (let step = 0; step < options.length; step += 1) {
      next = (next + direction + options.length) % options.length;
      if (!options[next]?.disabled) return next;
    }
    return -1;
  }, [options]);

  const openMenu = useCallback((startIndex = selectedIndex) => {
    if (disabled) return;
    if (!options.length) {
      setActiveIndex(-1);
    } else if (startIndex >= 0 && !options[startIndex]?.disabled) {
      setActiveIndex(startIndex);
    } else {
      setActiveIndex(enabledIndexFrom(0, 1));
    }
    setOpen(true);
  }, [disabled, enabledIndexFrom, options, selectedIndex]);

  const closeMenu = useCallback(() => setOpen(false), []);

  const moveActive = useCallback((direction) => {
    setActiveIndex((current) => {
      if (!options.length) return -1;
      if (current < 0) {
        return enabledIndexFrom(direction > 0 ? -1 : 0, direction);
      }
      return enabledIndexFrom(current, direction);
    });
  }, [enabledIndexFrom, options.length]);

  const choose = useCallback((option) => {
    if (!option || option.disabled) return;
    if (normalizeValue(option.value) !== normalized) {
      onChange?.(option.value);
    }
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }, [normalized, onChange]);

  const handleTriggerKeyDown = (event) => {
    if (disabled) return;
    const { key } = event;

    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        openMenu(key === 'ArrowDown'
          ? (selectedIndex >= 0 ? selectedIndex : 0)
          : (selectedIndex >= 0 ? selectedIndex : options.length - 1));
      } else {
        moveActive(key === 'ArrowDown' ? 1 : -1);
      }
      return;
    }

    if (open && key === 'Home') {
      event.preventDefault();
      setActiveIndex(enabledIndexFrom(-1, 1));
      return;
    }

    if (open && key === 'End') {
      event.preventDefault();
      setActiveIndex(enabledIndexFrom(0, -1));
      return;
    }

    if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      if (!open) {
        openMenu();
      } else if (activeIndex >= 0 && options[activeIndex]) {
        choose(options[activeIndex]);
      }
      return;
    }

    if (key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
      return;
    }

    if (key === 'Tab' && open) {
      closeMenu();
    }
  };

  const displayLabel = selected
    ? selected.label
    : loading
      ? 'Loading...'
      : placeholder;

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        id={baseId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={!labelledBy ? ariaLabel : undefined}
        aria-labelledby={labelledBy || undefined}
        aria-activedescendant={open && mounted && activeIndex >= 0 ? `${baseId}-option-${activeIndex}` : undefined}
        disabled={disabled}
        onClick={() => (open ? closeMenu() : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        className={`input flex cursor-pointer items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-50 ${
          open ? 'border-brand-500 ring-2 ring-brand-500/25' : ''
        } ${className}`}
      >
        <span className={`min-w-0 flex-1 truncate ${selected ? 'text-white' : 'text-zinc-500'}`}>
          {displayLabel}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-500" aria-hidden="true" />
          ) : null}
          <ChevronDown
            className={`h-4 w-4 text-zinc-500 transition-transform duration-200 ${
              open ? 'rotate-180 text-zinc-300' : ''
            }`}
            aria-hidden="true"
          />
        </span>
      </button>

      {mounted && position && typeof document !== 'undefined'
        ? createPortal(
          <div
            ref={panelRef}
            id={listboxId}
            role="listbox"
            aria-labelledby={labelledBy}
            aria-hidden={!open}
            data-select-panel={baseId}
            style={{
              position: 'fixed',
              left: position.left,
              width: position.width,
              maxHeight: position.maxHeight,
              ...(position.top !== undefined ? { top: position.top } : { bottom: position.bottom }),
            }}
            className={`z-[80] flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-ink-900/95 p-1.5 shadow-lift backdrop-blur-xl transition-[opacity,transform,visibility] duration-200 ease-out ${
              open && visible
                ? 'visible translate-y-0 scale-100 opacity-100'
                : 'pointer-events-none invisible -translate-y-1.5 scale-[0.98] opacity-0'
            } ${panelClassName}`}
          >
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {loading && options.length === 0 ? (
                <div className="flex items-center gap-2 px-2.5 py-3 text-xs text-zinc-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-500" aria-hidden="true" />
                  Loading...
                </div>
              ) : options.length === 0 ? (
                <p className="px-2.5 py-3 text-xs text-zinc-500">{emptyLabel}</p>
              ) : (
                <ul className="space-y-0.5" role="presentation">
                  {options.map((option, index) => {
                    const active = index === activeIndex;
                    const isSelected = index === selectedIndex;
                    return (
                      <li key={`${normalizeValue(option.value)}-${index}`} role="presentation">
                        <button
                          ref={(node) => {
                            if (node) optionRefs.current.set(index, node);
                            else optionRefs.current.delete(index);
                          }}
                          id={`${baseId}-option-${index}`}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          disabled={option.disabled}
                          tabIndex={-1}
                          onMouseEnter={() => {
                            if (!option.disabled) setActiveIndex(index);
                          }}
                          onClick={() => choose(option)}
                          className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40 ${
                            isSelected
                              ? 'bg-brand/10 text-brand-200'
                              : active
                                ? 'bg-white/[0.07] text-white'
                                : 'text-zinc-300'
                          } ${isSelected ? 'font-semibold' : ''}`}
                        >
                          <span className="truncate">{option.label}</span>
                          {isSelected ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-brand-400" aria-hidden="true" />
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>,
          document.body,
        )
        : null}
    </div>
  );
}
