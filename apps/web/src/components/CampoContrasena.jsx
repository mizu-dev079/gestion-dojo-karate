import { useId, useState } from 'react';
import IconoPerfil from './perfiles/IconoPerfil.jsx';

export default function CampoContrasena({ id: idProp, className = '', disabled, ...props }) {
  const idAutomatico = useId();
  const id = idProp ?? idAutomatico;
  const [visible, setVisible] = useState(false);
  return (
    <div className="campo-contrasena relative">
      <input
        {...props}
        id={id}
        type={visible ? 'text' : 'password'}
        disabled={disabled}
        className={`${className} campo-contrasena__entrada`}
      />
      <button
        type="button"
        disabled={disabled}
        aria-controls={id}
        aria-pressed={visible}
        aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setVisible((actual) => !actual)}
        title={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        className="campo-contrasena__alternar text-gray-600 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dojo-600 disabled:opacity-50"
      >
        <IconoPerfil nombre={visible ? 'ojoOculto' : 'ojo'} size={20} />
      </button>
    </div>
  );
}
