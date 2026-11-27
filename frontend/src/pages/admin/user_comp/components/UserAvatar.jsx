import { AvatarPreview } from "./AvatarPreview";

export const UserAvatar = ({ user }) => {
  const firstLetter = user.username?.charAt(0).toUpperCase() || "?";

  const avatarElement = (
    <div className="flex justify-center cursor-pointer hover:opacity-80 transition-opacity">
      {user.imageBase64 ? (
        <img
          src={user.imageBase64}
          alt={`Avatar de ${user.username}`}
          className="w-10 h-10 rounded-full object-cover border-2 border-gray-200"
        />
      ) : (
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg border-2 border-gray-200">
          {firstLetter}
        </div>
      )}
    </div>
  );

  return (
    <AvatarPreview
      trigger={avatarElement}
      imageSrc={user.imageBase64}
      fallbackInitial={firstLetter}
      side="right"
    />
  );
};
