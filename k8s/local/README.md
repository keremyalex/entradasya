# EntradasYa en Kubernetes local (Ubuntu WSL)

Este despliegue usa **kind dentro de Ubuntu WSL**, los ocho servicios de la aplicación, PostgreSQL, Mailpit y tres volúmenes persistentes. Nginx sigue sirviendo React y redirigiendo `/api`; su configuración se adapta al DNS de Kubernetes mediante un ConfigMap.

## Preparación

Abre Ubuntu WSL y entra a la carpeta del repositorio. Se necesitan Docker activo en Ubuntu, `.env` y `.env.images` en la raíz. `.env.images` viene del artefacto `signed-images` del workflow de `main`. No guardes esos archivos en Git.

```bash
cd '/mnt/d/Materias/Diplomado/Modulo 3/Practica 8/entradasya'
bash scripts/setup-kind-wsl.sh
```

El script instala versiones verificadas de `kind`, `kubectl`, Cosign y Helm en `~/.local/bin`, y crea el clúster `kind-entradasya`. Para usar las herramientas manualmente en esa terminal:

```bash
export PATH="$HOME/.local/bin:$PATH"
kubectl get nodes
```

## Desplegar la rama de prueba

```bash
bash scripts/deploy-k8s-local.sh --preview
bash scripts/smoke-k8s-local.sh
```

`--preview` construye localmente **pagos y notificaciones** con la corrección que les permite escuchar en la red del Pod. Esas dos imágenes locales **aún no están firmadas**. Las otras seis imágenes se toman por digest de GHCR y Cosign verifica sus firmas antes de aplicar los manifiestos. Este modo permite probar la rama sin publicar imágenes desde ella.

El despliegue crea `Secret` a partir de `.env`, ConfigMaps para Nginx y las migraciones SQL existentes, un `StatefulSet` de PostgreSQL y los `Deployments` y `Services` restantes. Los PDF y archivos de eventos usan PVC. Los Pods de la aplicación tienen UID numérico, raíz de solo lectura y privilegios reducidos.

## Falco en Kubernetes

```bash
bash scripts/deploy-falco-k8s-local.sh
kubectl -n falco logs -l app.kubernetes.io/name=falco -c falco -f
```

El chart oficial instala Falco en el nodo Linux como `DaemonSet`, con el controlador `modern_ebpf`. Sus alertas aparecen en los logs del Pod de Falco. Este despliegue es independiente de `docker-compose.falco.yml`.

Para demostrar una alerta, crea un Pod temporal que lea `/etc/shadow` y busca su nombre en los logs:

```bash
kubectl -n entradasya run falco-demo --image=busybox:1.36 --restart=Never \
  --command -- sh -c 'cat /etc/shadow >/dev/null; sleep 5'
kubectl -n falco logs -l app.kubernetes.io/name=falco -c falco --since=5m | grep falco-demo
kubectl -n entradasya delete pod falco-demo
```

La prueba local produjo `Sensitive file opened for reading by non-trusted program` con `k8s_pod_name=falco-demo`.

## Abrir la web

Mantén esta terminal abierta:

```bash
bash scripts/port-forward-k8s-local.sh
```

- Web: `http://IP_DE_WSL:18080` (el script muestra la IP exacta)
- Mailpit: `http://IP_DE_WSL:18025`

Usamos estos puertos para poder mantener Docker Compose en `8080` y `8025`. El despliegue configura `WEB_URL` con la IP actual de WSL para que los enlaces del correo abran la web. Si la IP cambia, vuelve a ejecutar el despliegue. `Ctrl+C` detiene los port-forward, pero deja los Pods ejecutándose. Puedes revisar el clúster con `kubectl -n entradasya get pods,services,pvc`.

## Pasar a ocho imágenes firmadas

Cuando se integren las correcciones de pagos y notificaciones a `main`, espera el workflow exitoso y descarga **su nuevo** artefacto `signed-images`. Sustituye `.env.images` por ese archivo y ejecuta:

```bash
bash scripts/deploy-k8s-local.sh
bash scripts/smoke-k8s-local.sh
```

Sin `--preview`, el script exige y verifica las **ocho** firmas de GitHub antes de desplegar. No reutilices el `.env.images` anterior: sus imágenes de pagos y notificaciones todavía escuchan en `127.0.0.1`.

## Alcance

Este clúster y sus credenciales de ejemplo son para pruebas locales. Antes de EKS habrá que definir gestión de secretos, base de datos y almacenamiento persistente adecuados, entrada HTTPS y un método de entrega de imágenes. Eliminar `kind` con `kind delete cluster --name entradasya` borra también los datos de prueba guardados en sus PVC.
