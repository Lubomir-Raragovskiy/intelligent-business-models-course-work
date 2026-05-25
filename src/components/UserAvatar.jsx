import React, { useEffect, useState } from 'react';

function getInitial(displayName, email) {
  const source = (displayName && displayName.trim()) || email || '?';
  return source.charAt(0).toUpperCase();
}

const UserAvatar = ({ photoURL, displayName, email, className = '' }) => {
  const [imageFailed, setImageFailed] = useState(false);
  const initial = getInitial(displayName, email);
  const alt = (displayName && displayName.trim()) || email || 'Профіль';

  useEffect(() => {
    setImageFailed(false);
  }, [photoURL]);

  if (photoURL && !imageFailed) {
    return (
      <img
        key={photoURL}
        src={photoURL}
        alt={alt}
        className={`app-user-avatar ${className}`.trim()}
        onError={() => setImageFailed(true)}
      />
    );
  }

  return (
    <span
      className={`app-user-avatar app-user-avatar-fallback ${className}`.trim()}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
};

export default UserAvatar;
