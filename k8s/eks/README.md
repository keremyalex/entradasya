# EntradasYa en EKS: laboratorio temporal

Este entorno usa un clúster `entradasya-test` en `sa-east-1`, un nodo EC2 Linux `c7i-flex.large` (2 vCPU, 4 GiB, elegible para Free), tres volúmenes EBS `gp3` y servicios internos de Kubernetes. No crea balanceador ni NAT Gateway. La web y Mailpit se abren con `kubectl port-forward` desde Ubuntu WSL. Falco se ejecuta como `DaemonSet` en el nodo.

**AWS cobra mientras existan los recursos.** EKS cobra USD 0,10 por hora con una versión de Kubernetes en soporte estándar, además de EC2, EBS e IPv4 pública. Consulta el saldo, la fecha de vencimiento y los productos cubiertos por tus créditos antes de crear el clúster. Un presupuesto de AWS es una alerta, no un límite automático de gasto. No dejes el clúster encendido después de la prueba.

## Requisitos

- El PR de Kubernetes debe estar integrado en `main` y el workflow de `main` debe haber firmado las **ocho** imágenes. Descarga el nuevo artefacto `signed-images` y guarda su contenido como `.env.images` en la raíz. El script EKS rechaza imágenes sin digest o firma válida.
- Conserva `.env` y `.env.images` fuera de Git. Cambia `JWT_SECRET`, `INTERNAL_API_KEY` y `POSTGRES_PASSWORD` por valores propios. La inicialización SQL del repositorio contiene contraseñas fijas para seis bases: este procedimiento está limitado a datos de prueba.
- La identidad AWS debe poder crear EKS, CloudFormation, VPC/EC2, IAM, el grupo de nodos y el complemento EBS CSI. Usa la misma identidad para crear, manejar y borrar el clúster.
- Ubuntu WSL necesita AWS CLI v2, `eksctl`, `kubectl`, Helm, Cosign, Python 3 y `curl`.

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
bash scripts/deploy-k8s-eks.sh
EXPECTED_KUBE_CONTEXT="$(aws eks describe-cluster --name entradasya-test --region sa-east-1 --query cluster.arn --output text)" \
  bash scripts/smoke-k8s-local.sh
bash scripts/deploy-falco-k8s-eks.sh
```

`cluster.yaml` crea una VPC nueva con subredes públicas para el nodo y desactiva el NAT Gateway. El complemento EBS CSI crea volúmenes para PostgreSQL, PDF y archivos de eventos. `storage-class.yaml` usa cifrado y borrado del volumen al eliminar su PVC. El script de despliegue verifica las firmas de GHCR con Cosign, genera el YAML final desde la plantilla compartida y crea los `Deployment`, `StatefulSet`, `Service`, PVC, ConfigMaps y Secret.

Si un Pod no cabe en el nodo, revisa `kubectl -n entradasya describe pod` y el consumo de `kubectl top nodes` antes de modificar el tamaño del grupo de nodos. Un cambio de tamaño aumenta el costo.

## Probar la web y Falco

En una terminal WSL, deja ejecutándose:

```bash
bash scripts/port-forward-k8s-eks.sh
```

El script muestra la IP de WSL. Desde Windows abre `http://IP_DE_WSL:28080` para la web y `http://IP_DE_WSL:28025` para Mailpit. Si cambia la IP de WSL, ejecuta otra vez el despliegue para actualizar `WEB_URL`.

En otra terminal WSL puedes demostrar la alerta:

```bash
kubectl -n entradasya run falco-demo --image=busybox:1.36 --restart=Never \
  --command -- sh -c 'cat /etc/shadow >/dev/null; sleep 5'
kubectl -n falco logs -l app.kubernetes.io/name=falco -c falco --since=5m | grep falco-demo
kubectl -n entradasya delete pod falco-demo
```

## Borrar el laboratorio

Detén el `port-forward` con `Ctrl+C` y luego:

```bash
export EXPECTED_AWS_ACCOUNT_ID='TU_ID_DE_CUENTA'
bash scripts/delete-eks-test.sh --delete
```

El script borra primero los namespaces para liberar los volúmenes y luego elimina el clúster con `eksctl`. Confirma en AWS que no queden instancias EC2, volúmenes EBS ni otros recursos del clúster. Borrar solo los nodos no detiene el cargo de EKS.
