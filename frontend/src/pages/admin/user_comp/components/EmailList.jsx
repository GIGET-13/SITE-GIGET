export const EmailList = ({ emails, userId, expandedEmails, setExpandedEmails }) => {
  if (!emails || emails.length === 0) return <span className="text-gray-400 text-xs">-</span>;

  const isExpanded = expandedEmails[userId];
  const visibleEmails = isExpanded ? emails : emails.slice(0, 2);
  const hiddenCount = emails.length - 2;

  return (
    <div className="flex flex-col gap-2">
      {visibleEmails.map((email) => (
        <div
          key={email}
          className="flex items-center px-2.5 py-1.5 bg-blue-50 text-blue-700 rounded-md border border-blue-200 shadow-sm hover:bg-blue-100 transition-colors"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-3.5 w-3.5 mr-2 flex-shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <title>Adresse email</title>
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
            />
          </svg>
          <span className="text-xs font-medium truncate">{email}</span>
        </div>
      ))}
      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() =>
            setExpandedEmails((prev) => ({
              ...prev,
              [userId]: !prev[userId],
            }))
          }
          className="m-auto inline-flex items-center gap-1 px-2 py-1 bg-red-50 text-red-600 rounded-md border border-red-100 text-xs font-medium hover:bg-red-100 transition-colors w-fit"
        >
          {isExpanded ? (
            <>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <title>Voir moins d'emails</title>
                <path
                  fillRule="evenodd"
                  d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z"
                  clipRule="evenodd"
                />
              </svg>
              Voir moins
            </>
          ) : (
            <>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <title>Voir plus d'emails</title>
                <path
                  fillRule="evenodd"
                  d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
              {`${hiddenCount} autre${hiddenCount > 1 ? "s" : ""}`}
            </>
          )}
        </button>
      )}
    </div>
  );
};
