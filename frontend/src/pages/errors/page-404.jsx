import { useEffect } from 'react';
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Home, TriangleAlert } from "lucide-react";
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from '@/components/toast';

export const Page404 = () => {
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');

        toast.error("Page introuvable", {
            description: (
                <span>
                    L’URL <code className="font-mono px-1 py-0.5 rounded">'{location.pathname}'</code> n’existe pas.
                </span>
            ),
            icon: <TriangleAlert className="text-red-500" />,
        });

        // ❌ Cleanup
        return () => {
            document.documentElement.classList.remove('light');
        };
    }, [location.pathname]);

    return (
        <div className="flex items-center justify-center h-screen bg-gradient-to-br from-slate-100 to-slate-200 px-4 text-black">
            <Card className="w-full max-w-xl shadow-2xl rounded-3xl border border-slate-200 bg-white/95">
                <CardHeader className="flex justify-between items-center space-x-4">
                    <CardTitle className="text-3xl font-extrabold text-red-500 tracking-tight ml-4">
                        Erreur 404
                    </CardTitle>
                    <img
                        src="/GIGET_LOGO.png"
                        alt="Logo GIGET"
                        className="h-16 w-auto"
                    />
                </CardHeader>
                <CardContent className="text-center space-y-6">
                    <CardDescription className="text-xl text-slate-600 font-medium">
                        Oups ! Cette page n’existe pas.
                    </CardDescription>
                    <p className="text-slate-600 text-base">
                        L’adresse <span className="px-2 py-1 rounded shadow-xl">{location.pathname}</span> est introuvable ou a été déplacée.
                    </p>
                    <Button
                        onClick={() => navigate('/')}
                        variant="default"
                        className="inline-flex items-center gap-2 px-6 py-3 text-base font-semibold rounded-xl shadow-md hover:shadow-lg transition"
                    >
                        <Home className="h-5 w-5" /> Retour à l'accueil
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
};
