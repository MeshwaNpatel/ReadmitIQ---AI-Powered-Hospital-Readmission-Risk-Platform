"use client";
import { useState } from "react";
import Link from "next/link";

interface Props {
  highRiskCount: number;
  mediumRiskCount: number;
}

export function AlertBanner({ highRiskCount, mediumRiskCount }: Props) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed || highRiskCount === 0) return null;

  const isCritical = highRiskCount >= 100;

  return (
    <div className={`rounded-xl border p-4 flex items-start gap-4 ${
      isCritical
        ? "bg-red-50 border-red-200"
        : "bg-amber-50 border-amber-200"
    }`}>
      {/* Icon */}
      <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
        isCritical ? "bg-red-100" : "bg-amber-100"
      }`}>
        <svg className={`w-5 h-5 ${isCritical ? "text-red-600" : "text-amber-600"}`}
          fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className={`font-semibold text-sm ${isCritical ? "text-red-800" : "text-amber-800"}`}>
          {highRiskCount} high-risk {highRiskCount === 1 ? "patient requires" : "patients require"} immediate attention
        </p>
        <p className={`text-sm mt-0.5 ${isCritical ? "text-red-600" : "text-amber-600"}`}>
          {isCritical
            ? `Critical alert — ${highRiskCount} patients are at high risk of 30-day readmission. Discharge planning review recommended.`
            : `${highRiskCount} patients are at high risk and ${mediumRiskCount} are at medium risk of 30-day readmission.`
          }
        </p>
        <div className="flex items-center gap-3 mt-3">
          <Link
            href="/patients?risk=HIGH"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white transition-colors ${
              isCritical ? "bg-red-600 hover:bg-red-700" : "bg-amber-600 hover:bg-amber-700"
            }`}
          >
            View high-risk patients
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </Link>
          <span className={`text-xs ${isCritical ? "text-red-500" : "text-amber-500"}`}>
            {mediumRiskCount} additional medium-risk patients
          </span>
        </div>
      </div>

      {/* Dismiss */}
      <button
        onClick={() => setDismissed(true)}
        className={`flex-shrink-0 p-1 rounded-lg transition-colors ${
          isCritical ? "text-red-400 hover:bg-red-100" : "text-amber-400 hover:bg-amber-100"
        }`}
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}
