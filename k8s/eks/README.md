# EntradasYa en EKS: laboratorio temporal

Este entorno usa un clúster `entradasya-test` en `sa-east-1`, un nodo EC2 Linux `c7i-flex.large` (2 vCPU, 4 GiB, elegible para Free) y tres volúmenes EBS `gp3`. Un Application Load Balancer (ALB) publica solo la web por el DNS que asigna AWS, sin dominio propio ni `port-forward`. Los demás servicios, PostgreSQL y Mailpit permanecen internos. Falco se ejecuta como `DaemonSet` en el nodo.

**AWS cobra mientras existan los recursos.** En este laboratorio se facturan EKS, EC2, EBS, IPv4 pública y el ALB. Consulta el saldo y los productos cubiertos por tus créditos antes de crear el clúster. Un presupuesto de AWS es una alerta, no un límite automático de gasto. El ALB expone la web por **HTTP**, así que usa solo datos y credenciales de prueba. No dejes el clúster encendido después de la prueba.

## Requisitos

- El PR de Kubernetes debe estar integrado en `main` y el workflow de `main` debe haber firmado las **ocho** imágenes. Descarga el nuevo artefacto `signed-images` y guarda su contenido como `.env.images` en la raíz. El script EKS rechaza imágenes sin digest o firma válida.
- Conserva `.env` y `.env.images` fuera de Git. Cambia `JWT_SECRET`, `INTERNAL_API_KEY` y `POSTGRES_PASSWORD` por valores propios. La inicialización SQL del repositorio contiene contraseñas fijas para seis bases: este procedimiento está limitado a datos de prueba.
- La identidad AWS debe poder crear EKS, CloudFormation, VPC/EC2, IAM, el grupo de nodos y el complemento EBS CSI. Usa la misma identidad para crear, manejar y borrar el clúster.
- Ubuntu WSL necesita AWS CLI v2, `eksctl`, `kubectl`, Helm, Cosign, Python 3 y `curl`. WSL solo administra AWS; los servicios se ejecutan en EKS.
- La identidad AWS necesita permisos para instalar el AWS Load Balancer Controller y crear su política IAM y el ALB.

## Preparar Ubuntu WSL

```bash
cd '/mnt/d/Materias/Diplomado/Modulo 3/Practica 8/entradasya'
bash scripts/setup-eks-tools-wsl.sh
export PATH="$HOME/.local/bin:$PATH"
```

La AWS CLI de Windows y la de WSL mantienen configuraciones separadas. En este equipo, WSL puede leer los archivos de configuración de Windows sin copiarlos. Ejecuta esto en cada terminal WSL donde uses los scripts:

```bash
export AWS_SHARED_CREDENTIALS_FILE=/mnt/c/Users/Alex/.aws/credentials
export AWS_CONFIG_FILE=/mnt/c/Users/Alex/.aws/config
```

También puedes configurar una identidad autorizada en WSL mediante un perfil o AWS SSO. **No compartas claves en el repositorio ni en el chat**. Comprueba la cuenta:

```bash
aws sts get-caller-identity
export EXPECTED_AWS_ACCOUNT_ID='TU_ID_DE_CUENTA'
```

## Crear y desplegar

```bash
bash scripts/create-eks-test.sh
bash scripts/install-alb-controller-eks.sh
bash scripts/publish-k8s-eks.sh
bash scripts/smoke-k8s-eks.sh
bash scripts/deploy-falco-k8s-eks.sh
```

`cluster.yaml` crea una VPC nueva con subredes públicas para el nodo y desactiva el NAT Gateway. El complemento EBS CSI crea volúmenes para PostgreSQL, PDF y archivos de eventos. `storage-class.yaml` usa cifrado y borrado del volumen al eliminar su PVC. `install-alb-controller-eks.sh` instala el controlador y sus permisos IAM. `publish-k8s-eks.sh` verifica las ocho firmas de GHCR mediante el script de despliegue, crea los recursos de Kubernetes, aplica `ingress.yaml`, espera el DNS del ALB y actualiza `WEB_URL` y `WEB_ORIGIN` con esa dirección. Los manifiestos compartidos están en `k8s/shared/`.

Si un Pod no cabe en el nodo, revisa `kubectl -n entradasya describe pod` y el consumo de `kubectl top nodes` antes de modificar el tamaño del grupo de nodos. Un cambio de tamaño aumenta el costo.

## Probar la web y Falco

`publish-k8s-eks.sh` muestra la URL pública `http://...elb.sa-east-1.amazonaws.com`. Ábrela desde Windows; no hace falta mantener WSL encendido. `smoke-k8s-eks.sh` prueba `/health` y `/api/events` a través del ALB. Mailpit permanece interno y no se expone a Internet.

En otra terminal WSL puedes demostrar la alerta:

```bash
kubectl -n entradasya run falco-demo --image=busybox:1.36 --restart=Never \
  --command -- sh -c 'cat /etc/shadow >/dev/null; sleep 5'
kubectl -n falco logs -l app.kubernetes.io/name=falco -c falco --since=5m | grep falco-demo
kubectl -n entradasya delete pod falco-demo
```

## Borrar el laboratorio

```bash
export EXPECTED_AWS_ACCOUNT_ID='TU_ID_DE_CUENTA'
bash scripts/delete-eks-test.sh --delete
```

El script elimina primero el Ingress para liberar el ALB, luego los namespaces y el controlador, y finalmente el clúster con `eksctl`. Confirma en AWS que no queden ALB, instancias EC2, volúmenes EBS ni otros recursos del clúster. Borrar solo los nodos no detiene el cargo de EKS.
