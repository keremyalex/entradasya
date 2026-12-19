# Rendered by scripts/deploy-k8s-local.sh using signed digests from .env.images.
apiVersion: v1
kind: ConfigMap
metadata:
  name: entradasya-config
data:
  WEB_ORIGIN: "@@WEB_URL@@"
  WEB_URL: "@@WEB_URL@@"
  MAIL_FROM: "no-reply@entradasya.local"
  JWT_EXPIRES_IN_SECONDS: "3600"
  HTTP_TIMEOUT_MS: "3000"
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: postgres-data
spec:
  accessModes: [ReadWriteOnce]
  storageClassName: @@STORAGE_CLASS@@
  resources:
    requests:
      storage: 2Gi
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: events-storage
spec:
  accessModes: [ReadWriteOnce]
  storageClassName: @@STORAGE_CLASS@@
  resources:
    requests:
      storage: 1Gi
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: tickets-storage
spec:
  accessModes: [ReadWriteOnce]
  storageClassName: @@STORAGE_CLASS@@
  resources:
    requests:
      storage: 1Gi
---
apiVersion: v1
kind: Service
metadata:
  name: entradasya-postgres
spec:
  selector:
    app: entradasya-postgres
  ports:
    - port: 5432
      targetPort: 5432
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: entradasya-postgres
spec:
  serviceName: entradasya-postgres
  replicas: 1
  selector:
    matchLabels:
      app: entradasya-postgres
  template:
    metadata:
      labels:
        app: entradasya-postgres
    spec:
      containers:
        - name: postgres
          image: postgres:17-alpine
          ports:
            - containerPort: 5432
          env:
            - name: PGDATA
              value: /var/lib/postgresql/data/pgdata
            - name: POSTGRES_USER
              valueFrom:
                secretKeyRef:
                  name: entradasya-runtime
                  key: POSTGRES_USER
            - name: POSTGRES_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: entradasya-runtime
                  key: POSTGRES_PASSWORD
          volumeMounts:
            - name: data
              mountPath: /var/lib/postgresql/data
            - name: db-init
              mountPath: /docker-entrypoint-initdb.d
              readOnly: true
            - name: migrations
              mountPath: /migrations
              readOnly: true
          readinessProbe:
            exec:
              command: [sh, -c, 'pg_isready -U "$POSTGRES_USER"']
            periodSeconds: 10
          resources:
            requests:
              cpu: 100m
              memory: 256Mi
            limits:
              memory: 512Mi
      volumes:
        - name: data
          persistentVolumeClaim:
            claimName: postgres-data
        - name: db-init
          configMap:
            name: entradasya-db-init
            defaultMode: 0755
        - name: migrations
          configMap:
            name: entradasya-db-migrations
---
apiVersion: v1
kind: Service
metadata:
  name: entradasya-mailpit
spec:
  selector:
    app: entradasya-mailpit
  ports:
    - name: smtp
      port: 1025
      targetPort: 1025
    - name: web
      port: 8025
      targetPort: 8025
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: entradasya-mailpit
spec:
  replicas: 1
  selector:
    matchLabels:
      app: entradasya-mailpit
  template:
    metadata:
      labels:
        app: entradasya-mailpit
    spec:
      containers:
        - name: mailpit
          image: axllent/mailpit:v1.24
          ports:
            - containerPort: 1025
            - containerPort: 8025
          readinessProbe:
            httpGet:
              path: /
              port: 8025
            periodSeconds: 10
          resources:
            requests:
              cpu: 25m
              memory: 32Mi
            limits:
              memory: 128Mi
---
apiVersion: v1
kind: Service
metadata:
  name: entradasya-auth-service
spec:
  selector:
    app: entradasya-auth-service
  ports:
    - port: 3001
      targetPort: 3001
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: entradasya-auth-service
spec:
  replicas: 1
  selector:
    matchLabels:
      app: entradasya-auth-service
  template:
    metadata:
      labels:
        app: entradasya-auth-service
    spec:
      containers:
        - name: app
          image: @@AUTH_IMAGE@@
          imagePullPolicy: IfNotPresent
          ports:
            - containerPort: 3001
          envFrom:
            - configMapRef:
                name: entradasya-config
          env:
            - name: PORT
              value: "3001"
            - name: DATABASE_URL
              value: "postgresql://auth_user:auth_pass@entradasya-postgres:5432/auth_db"
            - name: JWT_SECRET
              valueFrom:
                secretKeyRef:
                  name: entradasya-runtime
                  key: JWT_SECRET
            - name: INTERNAL_API_KEY
              valueFrom:
                secretKeyRef:
                  name: entradasya-runtime
                  key: INTERNAL_API_KEY
            - name: SERVICE_NAME
              value: "auth-service"
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            runAsNonRoot: true
            runAsUser: 1000
            runAsGroup: 1000
            capabilities:
              drop: [ALL]
            seccompProfile:
              type: RuntimeDefault
          livenessProbe:
            httpGet:
              path: /health/live
              port: 3001
            initialDelaySeconds: 20
            periodSeconds: 20
          readinessProbe:
            httpGet:
              path: /health/ready
              port: 3001
            initialDelaySeconds: 5
            periodSeconds: 10
          resources:
            requests:
              cpu: 50m
              memory: 64Mi
            limits:
              memory: 384Mi
---
apiVersion: v1
kind: Service
metadata:
  name: entradasya-events-service
spec:
  selector:
    app: entradasya-events-service
  ports:
    - port: 3002
      targetPort: 3002
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: entradasya-events-service
spec:
  replicas: 1
  selector:
    matchLabels:
      app: entradasya-events-service
  template:
    metadata:
      labels:
        app: entradasya-events-service
    spec:
      securityContext:
        fsGroup: 1000
      containers:
        - name: app
          image: @@EVENTS_IMAGE@@
          imagePullPolicy: IfNotPresent
          ports:
            - containerPort: 3002
          envFrom:
            - configMapRef:
                name: entradasya-config
          env:
            - name: PORT
              value: "3002"
            - name: DATABASE_URL
              value: "postgresql://events_user:events_pass@entradasya-postgres:5432/events_db"
            - name: JWT_SECRET
              valueFrom:
                secretKeyRef:
                  name: entradasya-runtime
                  key: JWT_SECRET
            - name: INTERNAL_API_KEY
              valueFrom:
                secretKeyRef:
                  name: entradasya-runtime
                  key: INTERNAL_API_KEY
            - name: SERVICE_NAME
              value: "events-service"
            - name: EVENT_IMAGES_PATH
              value: "/app/storage/event-images"
            - name: VENUE_MAPS_PATH
              value: "/app/storage/venue-maps"
          volumeMounts:
            - name: storage
              mountPath: /app/storage
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            runAsNonRoot: true
            runAsUser: 1000
            runAsGroup: 1000
            capabilities:
              drop: [ALL]
            seccompProfile:
              type: RuntimeDefault
          livenessProbe:
            httpGet:
              path: /health/live
              port: 3002
            initialDelaySeconds: 20
            periodSeconds: 20
          readinessProbe:
            httpGet:
              path: /health/ready
              port: 3002
            initialDelaySeconds: 5
            periodSeconds: 10
          resources:
            requests:
              cpu: 50m
              memory: 64Mi
            limits:
              memory: 384Mi
      volumes:
        - name: storage
          persistentVolumeClaim:
            claimName: events-storage
---
apiVersion: v1
kind: Service
metadata:
  name: entradasya-orders-service
spec:
  selector:
    app: entradasya-orders-service
  ports:
    - port: 3003
      targetPort: 3003
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: entradasya-orders-service
spec:
  replicas: 1
  selector:
    matchLabels:
      app: entradasya-orders-service
  template:
    metadata:
      labels:
        app: entradasya-orders-service
    spec:
      containers:
        - name: app
          image: @@ORDERS_IMAGE@@
          imagePullPolicy: IfNotPresent
          ports:
            - containerPort: 3003
          envFrom:
            - configMapRef:
                name: entradasya-config
          env:
            - name: PORT
              value: "3003"
            - name: DATABASE_URL
              value: "postgresql://orders_user:orders_pass@entradasya-postgres:5432/orders_db?schema=public"
            - name: JWT_SECRET
              valueFrom:
                secretKeyRef:
                  name: entradasya-runtime
                  key: JWT_SECRET
            - name: INTERNAL_API_KEY
              valueFrom:
                secretKeyRef:
                  name: entradasya-runtime
                  key: INTERNAL_API_KEY
            - name: EVENTS_SERVICE_URL
              value: "http://entradasya-events-service:3002"
            - name: PAYMENTS_SERVICE_URL
              value: "http://entradasya-payments-service:3004"
            - name: TICKETS_SERVICE_URL
              value: "http://entradasya-tickets-service:3005"
            - name: NOTIFICATIONS_SERVICE_URL
              value: "http://entradasya-notifications-service:3006"
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            runAsNonRoot: true
            runAsUser: 1000
            runAsGroup: 1000
            capabilities:
              drop: [ALL]
            seccompProfile:
              type: RuntimeDefault
          livenessProbe:
            httpGet:
              path: /health/live
              port: 3003
            initialDelaySeconds: 20
            periodSeconds: 20
          readinessProbe:
            httpGet:
              path: /health/ready
              port: 3003
            initialDelaySeconds: 5
            periodSeconds: 10
          resources:
            requests:
              cpu: 50m
              memory: 64Mi
            limits:
              memory: 384Mi
---
apiVersion: v1
kind: Service
metadata:
  name: entradasya-payments-service
spec:
  selector:
    app: entradasya-payments-service
  ports:
    - port: 3004
      targetPort: 3004
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: entradasya-payments-service
spec:
  replicas: 1
  selector:
    matchLabels:
      app: entradasya-payments-service
  template:
    metadata:
      labels:
        app: entradasya-payments-service
    spec:
      containers:
        - name: app
          image: @@PAYMENTS_IMAGE@@
          imagePullPolicy: IfNotPresent
          ports:
            - containerPort: 3004
          envFrom:
            - configMapRef:
                name: entradasya-config
          env:
            - name: PORT
              value: "3004"
            - name: DATABASE_URL
              value: "postgresql://payments_user:payments_pass@entradasya-postgres:5432/payments_db?schema=public"
            - name: INTERNAL_API_KEY
              valueFrom:
                secretKeyRef:
                  name: entradasya-runtime
                  key: INTERNAL_API_KEY
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            runAsNonRoot: true
            runAsUser: 1000
            runAsGroup: 1000
            capabilities:
              drop: [ALL]
            seccompProfile:
              type: RuntimeDefault
          livenessProbe:
            httpGet:
              path: /health/live
              port: 3004
            initialDelaySeconds: 20
            periodSeconds: 20
          readinessProbe:
            httpGet:
              path: /health/ready
              port: 3004
            initialDelaySeconds: 5
            periodSeconds: 10
          resources:
            requests:
              cpu: 50m
              memory: 64Mi
            limits:
              memory: 384Mi
---
apiVersion: v1
kind: Service
metadata:
  name: entradasya-tickets-service
spec:
  selector:
    app: entradasya-tickets-service
  ports:
    - port: 3005
      targetPort: 3005
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: entradasya-tickets-service
spec:
  replicas: 1
  selector:
    matchLabels:
      app: entradasya-tickets-service
  template:
    metadata:
      labels:
        app: entradasya-tickets-service
    spec:
      securityContext:
        fsGroup: 1000
      containers:
        - name: app
          image: @@TICKETS_IMAGE@@
          imagePullPolicy: IfNotPresent
          ports:
            - containerPort: 3005
          envFrom:
            - configMapRef:
                name: entradasya-config
          env:
            - name: PORT
              value: "3005"
            - name: DATABASE_URL
              value: "postgresql://tickets_user:tickets_pass@entradasya-postgres:5432/tickets_db?schema=public"
            - name: JWT_SECRET
              valueFrom:
                secretKeyRef:
                  name: entradasya-runtime
                  key: JWT_SECRET
            - name: INTERNAL_API_KEY
              valueFrom:
                secretKeyRef:
                  name: entradasya-runtime
                  key: INTERNAL_API_KEY
            - name: AUTH_SERVICE_URL
              value: "http://entradasya-auth-service:3001"
            - name: EVENTS_SERVICE_URL
              value: "http://entradasya-events-service:3002"
            - name: TICKETS_STORAGE_PATH
              value: "/app/storage/tickets"
          volumeMounts:
            - name: storage
              mountPath: /app/storage
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            runAsNonRoot: true
            runAsUser: 1000
            runAsGroup: 1000
            capabilities:
              drop: [ALL]
            seccompProfile:
              type: RuntimeDefault
          livenessProbe:
            httpGet:
              path: /health/live
              port: 3005
            initialDelaySeconds: 20
            periodSeconds: 20
          readinessProbe:
            httpGet:
              path: /health/ready
              port: 3005
            initialDelaySeconds: 5
            periodSeconds: 10
          resources:
            requests:
              cpu: 50m
              memory: 64Mi
            limits:
              memory: 384Mi
      volumes:
        - name: storage
          persistentVolumeClaim:
            claimName: tickets-storage
---
apiVersion: v1
kind: Service
metadata:
  name: entradasya-notifications-service
spec:
  selector:
    app: entradasya-notifications-service
  ports:
    - port: 3006
      targetPort: 3006
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: entradasya-notifications-service
spec:
  replicas: 1
  selector:
    matchLabels:
      app: entradasya-notifications-service
  template:
    metadata:
      labels:
        app: entradasya-notifications-service
    spec:
      containers:
        - name: app
          image: @@NOTIFICATIONS_IMAGE@@
          imagePullPolicy: IfNotPresent
          ports:
            - containerPort: 3006
          envFrom:
            - configMapRef:
                name: entradasya-config
          env:
            - name: PORT
              value: "3006"
            - name: INTERNAL_API_KEY
              valueFrom:
                secretKeyRef:
                  name: entradasya-runtime
                  key: INTERNAL_API_KEY
            - name: AUTH_SERVICE_URL
              value: "http://entradasya-auth-service:3001"
            - name: TICKETS_SERVICE_URL
              value: "http://entradasya-tickets-service:3005"
            - name: SMTP_HOST
              value: "entradasya-mailpit"
            - name: SMTP_PORT
              value: "1025"
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            runAsNonRoot: true
            runAsUser: 1000
            runAsGroup: 1000
            capabilities:
              drop: [ALL]
            seccompProfile:
              type: RuntimeDefault
          livenessProbe:
            httpGet:
              path: /health/live
              port: 3006
            initialDelaySeconds: 20
            periodSeconds: 20
          readinessProbe:
            httpGet:
              path: /health/ready
              port: 3006
            initialDelaySeconds: 5
            periodSeconds: 10
          resources:
            requests:
              cpu: 50m
              memory: 64Mi
            limits:
              memory: 384Mi
---
apiVersion: v1
kind: Service
metadata:
  name: entradasya-checkin-service
spec:
  selector:
    app: entradasya-checkin-service
  ports:
    - port: 3007
      targetPort: 3007
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: entradasya-checkin-service
spec:
  replicas: 1
  selector:
    matchLabels:
      app: entradasya-checkin-service
  template:
    metadata:
      labels:
        app: entradasya-checkin-service
    spec:
      containers:
        - name: app
          image: @@CHECKIN_IMAGE@@
          imagePullPolicy: IfNotPresent
          ports:
            - containerPort: 3007
          envFrom:
            - configMapRef:
                name: entradasya-config
          env:
            - name: PORT
              value: "3007"
            - name: DATABASE_URL
              value: "postgresql://checkin_user:checkin_pass@entradasya-postgres:5432/checkin_db?schema=public"
            - name: JWT_SECRET
              valueFrom:
                secretKeyRef:
                  name: entradasya-runtime
                  key: JWT_SECRET
            - name: INTERNAL_API_KEY
              valueFrom:
                secretKeyRef:
                  name: entradasya-runtime
                  key: INTERNAL_API_KEY
            - name: TICKETS_SERVICE_URL
              value: "http://entradasya-tickets-service:3005"
            - name: EVENTS_SERVICE_URL
              value: "http://entradasya-events-service:3002"
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            runAsNonRoot: true
            runAsUser: 1000
            runAsGroup: 1000
            capabilities:
              drop: [ALL]
            seccompProfile:
              type: RuntimeDefault
          livenessProbe:
            httpGet:
              path: /health/live
              port: 3007
            initialDelaySeconds: 20
            periodSeconds: 20
          readinessProbe:
            httpGet:
              path: /health/ready
              port: 3007
            initialDelaySeconds: 5
            periodSeconds: 10
          resources:
            requests:
              cpu: 50m
              memory: 64Mi
            limits:
              memory: 384Mi
---
apiVersion: v1
kind: Service
metadata:
  name: entradasya-web
spec:
  selector:
    app: entradasya-web
  ports:
    - port: 8080
      targetPort: 8080
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: entradasya-web
spec:
  replicas: 1
  selector:
    matchLabels:
      app: entradasya-web
  template:
    metadata:
      labels:
        app: entradasya-web
    spec:
      securityContext:
        fsGroup: 1000
      containers:
        - name: app
          image: @@WEB_IMAGE@@
          imagePullPolicy: IfNotPresent
          ports:
            - containerPort: 8080
          volumeMounts:
            - name: nginx-config
              mountPath: /etc/nginx/nginx.conf
              subPath: nginx.conf
              readOnly: true
            - name: nginx-tmp
              mountPath: /tmp
            - name: nginx-cache
              mountPath: /var/cache/nginx
            - name: nginx-run
              mountPath: /var/run
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            runAsNonRoot: true
            runAsUser: 1000
            runAsGroup: 1000
            capabilities:
              drop: [ALL]
            seccompProfile:
              type: RuntimeDefault
          livenessProbe:
            httpGet:
              path: /health
              port: 8080
            initialDelaySeconds: 20
            periodSeconds: 20
          readinessProbe:
            httpGet:
              path: /health
              port: 8080
            initialDelaySeconds: 5
            periodSeconds: 10
          resources:
            requests:
              cpu: 25m
              memory: 32Mi
            limits:
              memory: 128Mi
      volumes:
        - name: nginx-config
          configMap:
            name: entradasya-nginx
        - name: nginx-tmp
          emptyDir: {}
        - name: nginx-cache
          emptyDir: {}
        - name: nginx-run
          emptyDir: {}
