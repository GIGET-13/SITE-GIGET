/** Bordeaux GIGET — couleur de marque commune aux trois espaces. */
export const GIGET_BORDEAUX = "#800020";

/**
 * Coquille visuelle commune aux pages techniques du hub (relais SSO,
 * reprise d'espace, déconnexion).
 *
 * @param {object} props
 * @param {string} props.title - Titre affiché.
 * @param {React.ReactNode} props.children - Contenu.
 * @returns {JSX.Element}
 */
export function PortalsShell({ title, children }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-lg">
        <p
          className="text-lg font-black tracking-tight"
          style={{ color: GIGET_BORDEAUX }}
        >
          GIGET
        </p>
        <h1 className="mb-6 mt-1 text-base font-semibold text-slate-900">{title}</h1>
        {children}
      </div>
    </div>
  );
}
