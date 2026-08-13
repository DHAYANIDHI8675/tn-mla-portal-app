import { useEffect, useState } from 'react';
import { memberDisplayName } from '../utils/memberDisplay.js';

function initial(name) {
  return (name || '?').trim().charAt(0).toUpperCase();
}

export default function MlaAvatar({ c, className, decorative = false }) {
  const [imageFailed, setImageFailed] = useState(false);
  const name = memberDisplayName(c) || c.name;

  useEffect(() => {
    setImageFailed(false);
  }, [c.id, c.photo_url]);

  return (
    <div className={className}>
      {c.photo_url && !imageFailed ? (
        <img
          src={c.photo_url}
          alt={decorative ? '' : name}
          loading="lazy"
          decoding="async"
          draggable="false"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <span aria-hidden={decorative ? 'true' : undefined}>{initial(name)}</span>
      )}
    </div>
  );
}
