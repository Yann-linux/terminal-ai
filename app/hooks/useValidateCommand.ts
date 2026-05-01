"use client";

import { useState, useCallback } from "react";
import { supabase } from "../../lib/supabase";

type ValidationResult = {
  success: boolean;
  xpValue?: number | null;
  command?: string | null;
  error?: string | null;
};

type ValidateState = {
  loading: boolean;
  xpValue: number | null;
  command: string | null;
  isValid: boolean | null;
  error: string | null;
  validate: (cmd: string) => Promise<ValidationResult>;
};

export default function useValidateCommand(): ValidateState {
  const [loading, setLoading] = useState(false);
  const [xpValue, setXpValue] = useState<number | null>(null);
  const [command, setCommand] = useState<string | null>(null);
  const [isValid, setIsValid] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  const validate = useCallback(async (cmd: string): Promise<ValidationResult> => {
    setLoading(true);
    setError(null);
    setXpValue(null);
    setCommand(null);
    setIsValid(null);

    try {
      const { data, error: rpcError } = await supabase.rpc("validate_and_lookup_command", { cmd });

      if (rpcError) {
        const msg = rpcError.message || "Erreur lors de la validation";
        setError(msg);
        setIsValid(false);
        return { success: false, error: msg };
      }

      // rpc can return an array or a single object depending on the function definition
      type CommandLookupResult = { xp_value?: number | null; xp?: number | null; command?: string | null };
      const row = Array.isArray(data) ? (data[0] as CommandLookupResult) : (data as CommandLookupResult);

      if (!row) {
        setIsValid(false);
        setError(null);
        return { success: false };
      }

      const xp = row.xp_value ?? row.xp ?? null;
      const cmdReturned = row.command ?? null;

      if (xp == null) {
        setIsValid(false);
        setCommand(cmdReturned ?? cmd);
        return { success: false, command: cmdReturned ?? cmd };
      }

      setXpValue(Number(xp));
      setCommand(cmdReturned ?? cmd);
      setIsValid(true);
      return { success: true, xpValue: Number(xp), command: cmdReturned ?? cmd };
    } catch (catchError) {
      const err = catchError as { message?: string };
      const msg = err?.message ?? String(catchError);
      setError(msg);
      setIsValid(false);
      return { success: false, error: msg };
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    loading,
    xpValue,
    command,
    isValid,
    error,
    validate,
  };
}
