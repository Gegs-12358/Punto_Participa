// ============================================================
// usuarios.js - Gestión de Usuarios
// ============================================================
document.addEventListener('DOMContentLoaded', function () {
    const btnNuevo = document.getElementById('btnNuevoUsuario');
    const modalElement = document.getElementById('modalUsuario');
    const form = document.getElementById('formUsuario');
    const campoEmail = document.getElementById('email');
    const campoUsuario = document.getElementById('username');
    let emailOriginal = '', usuarioOriginal = '';

    // El usuario es lo que está antes de la @ del correo (el servidor lo calcula igual).
    // Una cuenta existente conserva su usuario mientras no cambie el correo.
    function actualizarUsuario() {
        if (!campoEmail || !campoUsuario) return;
        const correo = campoEmail.value.trim();
        if (usuarioOriginal && correo.toLowerCase() === emailOriginal.toLowerCase()) {
            campoUsuario.value = usuarioOriginal;
        } else {
            campoUsuario.value = correo.includes('@') ? correo.split('@')[0].trim().toLowerCase() : '';
        }
    }
    if (campoEmail) campoEmail.addEventListener('input', actualizarUsuario);

    // ============================================================
    // Abrir modal para NUEVO usuario
    // ============================================================
    if (btnNuevo) {
        btnNuevo.addEventListener('click', function () {
            document.getElementById('modalUsuarioLabel').textContent = 'Crear Usuario';
            form.reset();
            document.getElementById('user_id').value = '';
            emailOriginal = usuarioOriginal = '';
            actualizarUsuario();
            openModal(modalElement);
        });
    }

    // ============================================================
    // Abrir modal para EDITAR usuario
    // ============================================================
    document.querySelectorAll('.btn-editar-usuario').forEach(function (btn) {
        btn.addEventListener('click', function () {
            document.getElementById('modalUsuarioLabel').textContent = 'Editar Usuario';
            document.getElementById('user_id').value = this.dataset.id;
            document.getElementById('username').value = this.dataset.username || '';
            document.getElementById('nombre').value = this.dataset.nombre || '';
            document.getElementById('email').value = this.dataset.email || '';
            document.getElementById('rol').value = this.dataset.rol || '';
            document.getElementById('rut').value = this.dataset.rut || '';
            emailOriginal = this.dataset.email || '';
            usuarioOriginal = this.dataset.username || '';
            actualizarUsuario();

            const checkboxEstado = document.getElementById('estado');
            if (checkboxEstado) {
                checkboxEstado.checked = this.dataset.activo === '1';
            }

            openModal(modalElement);
        });
    });

    // ============================================================
    // BLOQUEAR / DESBLOQUEAR USUARIO
    // ============================================================
    document.querySelectorAll('.btn-bloquear-usuario').forEach(function (btn) {
        btn.addEventListener('click', function () {
            const usuarioId = this.dataset.id;
            const username = this.dataset.username;
            const accion = this.dataset.accion;

            const fila = this.closest('tr');
            const btnEditar = fila ? fila.querySelector('.btn-editar-usuario') : null;

            if (!btnEditar) {
                mostrarMensaje('Error: no se pudieron leer los datos del usuario.', 'danger');
                return;
            }

            const usernameActual = btnEditar.dataset.username || '';
            const nombreActual = btnEditar.dataset.nombre || '';
            const emailActual = btnEditar.dataset.email || '';
            const rolActual = btnEditar.dataset.rol || '';
            const rutActual = btnEditar.dataset.rut || '';
            const activoActual = btnEditar.dataset.activo === '1';

            let mensajeConfirm;
            if (accion === 'bloquear') {
                mensajeConfirm = '¿Bloquear a "' + usernameActual + '"?\n\n' +
                                 'El usuario no podrá iniciar sesión, pero su historial se conserva.';
            } else {
                mensajeConfirm = '¿Desbloquear a "' + usernameActual + '"?\n\n' +
                                 'El usuario podrá volver a iniciar sesión.';
            }

            if (!confirm(mensajeConfirm)) {
                return;
            }

            const formData = new FormData();
            formData.append('user_id', usuarioId);
            formData.append('nombre', nombreActual);
            formData.append('email', emailActual);
            formData.append('rol', rolActual);
            formData.append('rut', rutActual);
            formData.append('estado', activoActual ? 'off' : 'on');

            const self = this;
            self.disabled = true;
            const iconOriginal = self.innerHTML;
            self.classList.add('cargando');   // mismo ícono, atenuado, mientras responde el servidor

            fetch('/usuarios/guardar/', {
                method: 'POST',
                body: formData,
                headers: { 'X-CSRFToken': getCookie('csrftoken') },
                credentials: 'same-origin'
            })
                .then(function (response) { return response.json(); })
                .then(function (data) {
                    if (data.success) {
                        const accionExitosa = accion === 'bloquear' ? 'bloqueado' : 'desbloqueado';
                        mostrarMensaje('Usuario ' + accionExitosa + ' correctamente.', 'success');
                        setTimeout(function () { window.location.reload(); }, 1000);
                    } else {
                        self.disabled = false;
                        self.classList.remove('cargando');
                        self.innerHTML = iconOriginal;
                        mostrarMensaje(data.message || 'Error al cambiar el estado del usuario.', 'danger');
                    }
                })
                .catch(function (error) {
                    console.error('Error al cambiar estado:', error);
                    self.disabled = false;
                    self.classList.remove('cargando');
                    self.innerHTML = iconOriginal;
                    mostrarMensaje('Error al conectar con el servidor.', 'danger');
                });
        });
    });

        // ============================================================
    // Enviar formulario para guardar
    // ============================================================
        if (form) {
        form.addEventListener('submit', function (e) {
            e.preventDefault();

            const csrftoken = getCookie('csrftoken');

            function enviar(formData) {
                fetch('/usuarios/guardar/', {
                    method: 'POST',
                    body: formData,
                    headers: { 'X-CSRFToken': csrftoken },
                    credentials: 'same-origin'
                })
                    .then(function (response) { return response.json(); })
                    .then(function (data) {
                        if (data.success) {
                            if (data.password_temporal) {
                                mostrarPasswordTemporal(data.password_temporal);
                            } else if (data.usuario_cambiado) {
                                closeModal(modalElement);
                                abrirModalGlobal('Usuario actualizado',
                                    '<p>Como cambió el correo, desde ahora esta persona inicia sesión como <strong>' +
                                    escapeHtml(data.username) + '</strong>. Avísale el cambio.</p>', 'warning');
                                const modalGlobal = document.getElementById('globalMessageModal');
                                if (modalGlobal) {
                                    modalGlobal.addEventListener('modal:hidden', function handler() {
                                        modalGlobal.removeEventListener('modal:hidden', handler);
                                        window.location.reload();
                                    });
                                }
                            } else {
                                window.location.reload();
                            }
                        } else if (data.confirmar_rut) {
                            // El servidor pide confirmar el cambio de RUT
                            if (confirm(data.message || '¿Confirmas el cambio de RUT o documento?')) {
                                formData.append('confirmar_rut', 'true');
                                enviar(formData);
                            }
                        } else {
                            mostrarMensaje(data.message || 'Error al guardar el usuario.', 'danger');
                        }
                    })
                    .catch(function (error) {
                        console.error('Error al guardar usuario:', error);
                        mostrarMensaje('Error al conectar con el servidor.', 'danger');
                    });
            }

            enviar(new FormData(this));
        });
    }

        // ============================================================
    // Mostrar la contraseña temporal generada al crear un usuario
    // ============================================================
    function mostrarPasswordTemporal(password) {
        // 1. Cerrar primero el modal de crear/editar usuario,
        //    para que no quede abierto detrás del mensaje.
        closeModal(modalElement);

        const mensaje =
            '<p>El usuario fue creado correctamente. Esta es su contraseña temporal:</p>' +
            '<div class="alert alert-warning text-center">' +
            '<strong style="font-size: 1.3rem; letter-spacing: 1px;">' + escapeHtml(password) + '</strong>' +
            '</div>' +
            '<p class="small text-muted mb-0">' +
            'Cópiala y entrégasela de forma segura a la persona. No podrás volver a verla después de cerrar este mensaje. ' +
            'Deberá cambiarla al iniciar sesión por primera vez.' +
            '</p>';

        abrirModalGlobal('Usuario creado', mensaje, 'success');

        // 2. Recargar la tabla cuando el usuario cierre este mensaje,
        //    sin importar si lo cerró con el botón, la "x" o Escape.
        const modalGlobal = document.getElementById('globalMessageModal');
        if (modalGlobal) {
            modalGlobal.addEventListener('modal:hidden', function handler() {
                modalGlobal.removeEventListener('modal:hidden', handler);
                window.location.reload();
            });
        }
    }
});