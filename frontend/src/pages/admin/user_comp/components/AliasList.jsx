export const AliasList = ({ aliases, userId, expandedAliases, setExpandedAliases }) => {
  if (!aliases || aliases.length === 0) return <span className="text-gray-400 text-xs">-</span>;

  const isExpanded = expandedAliases[userId];
  const visibleAliases = isExpanded ? aliases : aliases.slice(0, 3);
  const hiddenCount = aliases.length - 3;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {visibleAliases.map((alias) => (
          <span
            key={alias}
            className="px-2.5 py-1 bg-purple-50 text-purple-700 rounded-md text-xs font-medium border border-purple-200 shadow-sm"
          >
            {alias}
          </span>
        ))}
      </div>
      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() =>
            setExpandedAliases((prev) => ({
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
                <title>Voir moins d'alias</title>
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
                <title>Voir plus d'alias</title>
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
