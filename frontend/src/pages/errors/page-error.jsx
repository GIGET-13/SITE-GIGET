import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, Home, RefreshCcw } from "lucide-react";
import { useNavigate, useRouteError } from "react-router-dom";

export const PageError = () => {
  const error = useRouteError();
  const navigate = useNavigate();

  return (
    <div className="flex items-center justify-center h-screen bg-gradient-to-br from-slate-100 to-slate-200 px-4 text-black">
      <Card className="w-full max-w-xl shadow-2xl rounded-3xl border border-slate-200 bg-white/95">
        <CardHeader className="flex justify-between items-center space-x-4">
          <CardTitle className="text-3xl font-extrabold text-red-600 tracking-tight ml-4 flex items-center gap-2">
            <AlertCircle className="h-8 w-8" />
            Erreur
          </CardTitle>
          <img src="/GIGET_LOGO.png" alt="Logo GIGET" className="h-16 w-auto" />
        </CardHeader>
        <CardContent className="text-center space-y-6">
          <CardDescription className="text-xl text-slate-600 font-medium">
            Une erreur inattendue s'est produite.
          </CardDescription>
          <div className="bg-red-50 text-red-700 p-4 rounded-xl text-sm font-mono text-left overflow-auto max-h-40">
            {error?.statusText || error?.message || "Erreur interne de l'application"}
          </div>
          <div className="flex justify-center gap-4 pt-4">
            <Button
              onClick={() => window.location.reload()}
              variant="outline"
              className="inline-flex items-center gap-2 px-6 py-3 text-base font-semibold rounded-xl"
            >
              <RefreshCcw className="h-5 w-5" /> Réessayer
            </Button>
            <Button
              onClick={() => navigate("/")}
              variant="default"
              className="inline-flex items-center gap-2 px-6 py-3 text-base font-semibold rounded-xl shadow-md hover:shadow-lg transition bg-red-600 hover:bg-red-700 text-white"
            >
              <Home className="h-5 w-5" /> Retour à l'accueil
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
