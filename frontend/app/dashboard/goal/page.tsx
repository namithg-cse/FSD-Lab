"use client";

import { useEffect, useState, type FormEvent } from "react";
import Gate from "@/components/gate";
import { api } from "@/lib/api";

type Footprint = {
  month: string;
  result: {
    totalKgCO2e: number;
  };
};

type Goal = {
  baselineKg: number;
  targetKg: number;
  targetMonth: string;
};

const STORAGE_KEY = "ecometrics-monthly-goal";

const formatKg = (value: number) =>
  new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 }).format(value);

function previousMonth(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);

  return monthNumber === 1
    ? `${year - 1}-12`
    : `${year}-${String(monthNumber - 1).padStart(2, "0")}`;
}

function GoalPageContent() {
  const [footprints, setFootprints] = useState<Footprint[]>([]);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [targetKg, setTargetKg] = useState("");
  const [targetMonth, setTargetMonth] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedGoal = localStorage.getItem(STORAGE_KEY);

    if (storedGoal) {
      try {
        const saved = JSON.parse(storedGoal) as Goal;
        setGoal(saved);
        setTargetKg(String(saved.targetKg));
        setTargetMonth(saved.targetMonth);
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }

    api("/api/footprints")
      .then((data) => {
        setFootprints(Array.isArray(data) ? data : []);
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : "Could not load saved footprints.");
      })
      .finally(() => setLoading(false));
  }, []);

  const ordered = [...footprints].sort((a, b) => a.month.localeCompare(b.month));
  const latest = ordered[ordered.length - 1];

  function saveGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!latest) {
      setError("Save a monthly footprint before setting a goal.");
      return;
    }

    const target = Number(targetKg);

    if (!Number.isFinite(target) || target < 0 || target >= latest.result.totalKgCO2e) {
      setError("Enter a target below your latest footprint.");
      return;
    }

    if (!targetMonth) {
      setError("Choose the month you want to reach your target.");
      return;
    }

    const newGoal: Goal = {
      baselineKg: latest.result.totalKgCO2e,
      targetKg: target,
      targetMonth,
    };

    localStorage.setItem(STORAGE_KEY, JSON.stringify(newGoal));
    setGoal(newGoal);
  }

  let streak = 0;

  if (goal && latest) {
    let expectedMonth = latest.month;

    for (const footprint of [...ordered].reverse()) {
      if (
        footprint.month !== expectedMonth ||
        footprint.result.totalKgCO2e > goal.targetKg
      ) {
        break;
      }

      streak += 1;
      expectedMonth = previousMonth(expectedMonth);
    }
  }

  const progress =
    goal && latest && goal.baselineKg > goal.targetKg
      ? Math.max(
          0,
          Math.min(
            100,
            ((goal.baselineKg - latest.result.totalKgCO2e) /
              (goal.baselineKg - goal.targetKg)) *
              100,
          ),
        )
      : 0;

  return (
    <main className="min-h-screen bg-background px-5 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-semibold">Monthly reduction goal</h1>
        <p className="mt-2 text-muted-foreground">
          Set a footprint target and track your progress across saved months.
        </p>

        {loading ? (
          <p className="mt-8 text-sm text-muted-foreground">Loading your footprints…</p>
        ) : !latest ? (
          <p className="mt-8 rounded-xl border p-5 text-sm">
            Save a monthly footprint in the calculator before setting a goal.
          </p>
        ) : (
          <section className="mt-8 rounded-2xl border border-border/70 bg-card p-5 sm:p-7">
            <p className="text-sm text-muted-foreground">
              Latest saved footprint:{" "}
              <strong>{formatKg(latest.result.totalKgCO2e)} kg CO₂e</strong>
            </p>

            <form onSubmit={saveGoal} className="mt-6 flex flex-wrap items-end gap-4">
              <label className="grid gap-2 text-sm">
                Target footprint (kg CO₂e)
                <input
                  className="rounded-md border bg-background px-3 py-2"
                  type="number"
                  min="0"
                  step="0.1"
                  required
                  value={targetKg}
                  onChange={(event) => setTargetKg(event.target.value)}
                  placeholder="For example, 150"
                />
              </label>

              <label className="grid gap-2 text-sm">
                Target month
                <input
                  className="rounded-md border bg-background px-3 py-2"
                  type="month"
                  required
                  value={targetMonth}
                  onChange={(event) => setTargetMonth(event.target.value)}
                />
              </label>

              <button
                className="rounded-md bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-700"
                type="submit"
              >
                Save goal
              </button>
            </form>

            {goal && (
              <div className="mt-8">
                <div className="flex flex-wrap justify-between gap-2 text-sm">
                  <span>Progress toward target</span>
                  <span>{Math.round(progress)}%</span>
                </div>

                <div
                  className="mt-2 h-4 overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-label="Progress toward footprint goal"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress)}
                >
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>

                <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
                  <span>
                    Current: {formatKg(latest.result.totalKgCO2e)} kg CO₂e
                  </span>
                  <span>Target: {formatKg(goal.targetKg)} kg CO₂e</span>
                  <span>Deadline: {goal.targetMonth}</span>
                </div>

                <p className="mt-5 rounded-lg bg-emerald-500/10 p-4">
                  <strong>{streak}-month streak</strong>
                  <span className="text-muted-foreground">
                    {" "}
                    at or below your target
                  </span>
                </p>
              </div>
            )}
          </section>
        )}

        {error && (
          <p className="mt-4 text-sm text-red-500" role="alert">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}

export default function GoalPage() {
  return (
    <Gate>
      <GoalPageContent />
    </Gate>
  );
}