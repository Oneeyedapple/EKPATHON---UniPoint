'use client';

export function PrintButton() {
  return (
    <button type="button" className="btn btn-primary btn-lg" onClick={() => window.print()}>
      Εκτύπωση
    </button>
  );
}
