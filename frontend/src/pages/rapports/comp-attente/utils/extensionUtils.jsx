import { Badge } from "@/components/ui/badge";
import React from "react";

export const renderExtensionBadges = (extensions) => {
    return extensions.map((ext, i) => {
        const isExcel = ["xls", "xlsx", "xlsm", "xlsb"].includes(
            ext.toLowerCase()
        );
        const isPdf = ext.toLowerCase() === "pdf";

        return (
            <Badge
                key={i}
                variant="outline"
                className={`font-bold ${isPdf
                        ? "bg-red-600 text-white"
                        : isExcel
                            ? "bg-green-600 text-white"
                            : "bg-gray-600 text-white"
                    }`}
            >
                {isExcel ? "EXCEL" : ext.toUpperCase()}
            </Badge>
        );
    });
};
