export const NoFilesMessage = () => (
  <div className="flex flex-col items-center justify-center p-10 text-center">
    <div className="bg-green-50 rounded-full p-6 mb-5">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="48"
        height="48"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-green-500"
      >
        <title>Aucun fichier à traiter</title>
        <circle cx="12" cy="12" r="10" />
        <path d="M8 14s1.5 2 4 2 4-2 4-2" />
        <line x1="9" y1="9" x2="9.01" y2="9" />
        <line x1="15" y1="9" x2="15.01" y2="9" />
      </svg>
    </div>
    <h2 className="text-2xl font-bold text-gray-800 mb-2">Aucun rapport à traiter !</h2>
    <p className="text-gray-600 mb-4">
      Il n'y a aucun fichier à traiter dans AA Site pour le moment.
    </p>
  </div>
);
