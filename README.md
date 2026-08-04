# LINAGRO GAEVNA

Plataforma de comercialización agrícola en línea (Facatativá): compradores, productores, envíos y panel admin.

## Inicio local

```bash
npm install
npm start
```

Abre http://localhost:3847

| Rol | Correo | Clave |
|-----|--------|-------|
| Admin | admin@linagro.co | admin123 |
| Productor | elrosal@linagro.co | campo123 |
| Productor | esperanza@linagro.co | campo123 |
| Productor | frutos@linagro.co | campo123 |

Las fotos del catálogo están en `public/nana/`.

## Subir a GitHub

```bash
cd linagro-gaevna
git init
git add .
git commit -m "LINAGRO GAEVNA: plataforma agrícola con envíos y catálogo"
gh repo create linagro-gaevna --public --source=. --remote=origin --push
```

O crea el repo vacío en github.com y luego:

```bash
git remote add origin https://github.com/TU_USUARIO/linagro-gaevna.git
git branch -M main
git push -u origin main
```

## Dominio / publicación (importante)

**GitHub Pages solo sirve páginas estáticas.** Esta app usa Node.js + SQLite, así que **no funciona solo con GitHub Pages**.

Opciones recomendadas (gratis):

### 1) Render (recomendada)

1. Entra a https://render.com y conéctate con GitHub  
2. **New → Web Service** → elige el repo `linagro-gaevna`  
3. Configura:
   - Build: `npm install`
   - Start: `npm start`
   - Instance: Free  
4. Render te da una URL tipo `https://linagro-gaevna.onrender.com`  
5. (Opcional) En Render → Settings → Custom Domain puedes poner un dominio propio  

También puedes usar el archivo `render.yaml` del proyecto (Blueprint).

### 2) Railway / Fly.io

Igual: conectas el repo de GitHub y despliegas el servicio Node.

### ¿Y el dominio `*.github.io`?

Sirve solo si conviertes el front a estático. Con el backend actual, usa **Render + dominio** (gratis en el plan free de Render, o tu dominio .com apuntando a Render).

## Estructura

- `server/` — API Express + SQLite  
- `public/` — interfaz (landing, login, comprador, productor, admin)  
- `public/nana/` — fotos de productos  
- `data/` — base de datos local (no se sube a git)
