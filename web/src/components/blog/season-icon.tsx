export function SeasonIcon({ label }: { label: string }) {
  if (label.startsWith("Winter")) {
    return (
      <svg
        aria-hidden="true"
        className="mr-1.5 h-3.5 w-3.5"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="m10 20-2.5-2.5L10 15" />
        <path d="M14 20l2.5-2.5L14 15" />
        <path d="m20 10-2.5-2.5L15 10" />
        <path d="m20 14-2.5 2.5L15 14" />
        <path d="m4 10 2.5-2.5L9 10" />
        <path d="m4 14 2.5 2.5L9 14" />
        <path d="m10 4-2.5 2.5L10 9" />
        <path d="m14 4 2.5 2.5L14 9" />
        <path d="M12 2v20" />
        <path d="M22 12H2" />
        <path d="m19 5-3.5 3.5" />
        <path d="m5 19 3.5-3.5" />
        <path d="m5 5 3.5 3.5" />
        <path d="m19 19-3.5-3.5" />
      </svg>
    );
  }

  if (label.startsWith("Spring")) {
    return (
      <svg
        aria-hidden="true"
        className="mr-1.5 h-3.5 w-3.5"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M12 22c4.2 0 7-3.22 7-8.25V10c0-3.24-2.1-5.5-5.5-5.5-1.92 0-3.5 1.05-3.5 1.05S8.42 4.5 6.5 4.5C3.1 4.5 1 6.76 1 10v3.75C1 18.78 3.8 22 8 22" />
        <path d="M12 22v-9" />
        <path d="M12 22a8.5 8.5 0 0 0 4-13" />
        <path d="M12 22a8.5 8.5 0 0 1-4-13" />
      </svg>
    );
  }

  if (label.startsWith("Summer")) {
    return (
      <svg
        aria-hidden="true"
        className="mr-1.5 h-3.5 w-3.5"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2" />
        <path d="M12 20v2" />
        <path d="m4.93 4.93 1.41 1.41" />
        <path d="m17.66 17.66 1.41 1.41" />
        <path d="M2 12h2" />
        <path d="M20 12h2" />
        <path d="m6.34 17.66-1.41 1.41" />
        <path d="m19.07 4.93-1.41 1.41" />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      className="mr-1.5 h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M14.5 22.5 12 17l-2.5 5.5" />
      <path d="M12 17v-4" />
      <path d="m16 13-4-4-4 4" />
      <path d="M12 9V2" />
      <path d="m8 6 4-4 4 4" />
    </svg>
  );
}
