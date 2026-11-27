import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export const AvatarPreview = ({
  trigger,
  imageSrc,
  fallbackInitial,
  side = "right",
}) => {
  return (
    <Popover>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent className="w-auto p-0 border-none shadow-lg" side={side}>
        <div className="relative">
          {imageSrc ? (
            <img
              src={imageSrc}
              alt="Aperçu"
              className="w-32 h-32 rounded-lg object-cover"
            />
          ) : (
            <div className="w-32 h-32 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold text-4xl">
              {fallbackInitial}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};
