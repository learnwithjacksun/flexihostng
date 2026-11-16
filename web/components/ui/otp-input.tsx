"use client";

import { useEffect, useRef } from "react";

/**
 * 5-box code input used by the sign-in OTP, the admin passcode and the passcode settings.
 * Controlled: `value` is a string of digits (max `length`). Supports auto-advance, backspace,
 * paste / autofill of the whole code and an `onComplete` callback when the last digit lands.
 */
export default function OtpInput({
  value,
  onChange,
  onComplete,
  length = 5,
  disabled,
  mask,
  invalid,
  autoFocus,
  label = "Digit",
}: {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (code: string) => void;
  length?: number;
  disabled?: boolean;
  /** Hide the digits (passcodes). */
  mask?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
  label?: string;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? "");

  // After a reset (value cleared), put focus back on the first box.
  const wasFilled = useRef(false);
  useEffect(() => {
    if (value === "" && wasFilled.current) refs.current[0]?.focus();
    wasFilled.current = value !== "";
  }, [value]);

  function setAt(i: number, chunk: string) {
    const d = chunk.replace(/\D/g, "");
    if (!d) return;
    const next = digits.slice();
    d.slice(0, length - i)
      .split("")
      .forEach((ch, k) => (next[i + k] = ch));
    const joined = next.join("");
    refs.current[Math.min(i + d.length, length - 1)]?.focus();
    onChange(joined);
    if (joined.length === length && next.every(Boolean)) onComplete?.(joined);
  }

  function onKeyDown(i: number, e: React.KeyboardEvent) {
    if (e.key === "Backspace") {
      e.preventDefault();
      const next = digits.slice();
      if (next[i]) {
        next[i] = "";
      } else if (i > 0) {
        next[i - 1] = "";
        refs.current[i - 1]?.focus();
      }
      onChange(next.join("").slice(0, length));
    } else if (e.key === "ArrowLeft" && i > 0) {
      refs.current[i - 1]?.focus();
    } else if (e.key === "ArrowRight" && i < length - 1) {
      refs.current[i + 1]?.focus();
    }
  }

  return (
    <div className="flex justify-between gap-2" role="group">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          type={mask ? "password" : "text"}
          onChange={(e) => setAt(i, e.target.value)}
          onKeyDown={(e) => onKeyDown(i, e)}
          onFocus={(e) => e.target.select()}
          inputMode="numeric"
          autoComplete={i === 0 && !mask ? "one-time-code" : "off"}
          autoFocus={autoFocus && i === 0}
          maxLength={length}
          aria-label={`${label} ${i + 1}`}
          aria-invalid={invalid}
          disabled={disabled}
          className={`size-14 w-full max-w-14 rounded-2xl border bg-surface text-center text-xl font-semibold outline-none focus:border-brand disabled:opacity-60 ${
            invalid ? "border-red-500" : "border-border"
          }`}
        />
      ))}
    </div>
  );
}
