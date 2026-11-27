import React, { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";

/**
 * Strips leading zeros before another digit (e.g. "050" -> "50", "0.5" -> "0.5")
 * and validates that the string is a valid numeric input.
 * Returns null if the input contains invalid characters.
 */
export function sanitizeNumericString(
  raw: string,
  allowDecimal = true,
): string | null {
  const cleaned = raw.replace(/^0+(?=\d)/, "");
  const pattern = allowDecimal ? /^\d*\.?\d*$/ : /^\d*$/;
  return cleaned === "" || pattern.test(cleaned) ? cleaned : null;
}

export interface NumericInputProps
  extends Omit<
    React.ComponentProps<typeof Input>,
    "type" | "value" | "onChange" | "inputMode"
  > {
  value: number | string;
  onValueChange: (value: number) => void;
  allowDecimal?: boolean;
  min?: number;
  max?: number;
  defaultValueOnBlur?: number;
}

/**
 * Numeric input that manages its display value as a string to prevent
 * leading-zero artifacts ("050") and allows clearing the field completely
 * without snapping back to 0 until blur.
 */
export function NumericInput({
  value,
  onValueChange,
  allowDecimal = false,
  min,
  max,
  defaultValueOnBlur = 0,
  placeholder = "0",
  onBlur,
  onFocus,
  ...props
}: NumericInputProps) {
  const isFocusedRef = useRef(false);

  const formatExternal = (val: number | string) => {
    if (val === "" || val === null || val === undefined) return "";
    const num = Number(val);
    if (Number.isNaN(num)) return "";
    if (num === 0 && defaultValueOnBlur === 0) return "";
    return String(num);
  };

  const [displayValue, setDisplayValue] = useState<string>(() =>
    formatExternal(value),
  );

  useEffect(() => {
    if (!isFocusedRef.current) {
      setDisplayValue(formatExternal(value));
    }
  }, [value, defaultValueOnBlur]);

  const clamp = (num: number) => {
    let result = num;
    if (min !== undefined) result = Math.max(min, result);
    if (max !== undefined) result = Math.min(max, result);
    return result;
  };

  return (
    <Input
      {...props}
      type="text"
      inputMode={allowDecimal ? "decimal" : "numeric"}
      placeholder={placeholder}
      value={displayValue}
      onFocus={(e) => {
        isFocusedRef.current = true;
        onFocus?.(e);
      }}
      onChange={(e) => {
        const cleaned = sanitizeNumericString(e.target.value, allowDecimal);
        if (cleaned === null) return;
        setDisplayValue(cleaned);
        if (cleaned !== "" && cleaned !== ".") {
          const parsed = allowDecimal
            ? parseFloat(cleaned)
            : parseInt(cleaned, 10);
          if (!Number.isNaN(parsed)) {
            onValueChange(parsed);
          }
        }
      }}
      onBlur={(e) => {
        isFocusedRef.current = false;
        const parsed =
          displayValue === "" || displayValue === "."
            ? defaultValueOnBlur
            : allowDecimal
              ? parseFloat(displayValue)
              : parseInt(displayValue, 10);
        const finalVal = clamp(
          Number.isNaN(parsed) ? defaultValueOnBlur : parsed,
        );
        onValueChange(finalVal);
        setDisplayValue(
          finalVal === 0 && defaultValueOnBlur === 0 ? "" : String(finalVal),
        );
        onBlur?.(e);
      }}
    />
  );
}

