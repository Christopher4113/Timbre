"""Deploy the scorer to Modal (Starter plan: $30/month free compute, scales to zero).

    uv run --with modal modal setup                                  # once: log in
    uv run --with modal modal secret create timbre-ml ML_SECRET=...  # same value as Vercel's ML_SECRET
    uv run --with modal modal deploy modal_app.py

The deploy prints a URL like https://<workspace>--timbre-ml-web.modal.run: set it as ML_URL in Vercel.
"""

import modal

image = (
    modal.Image.debian_slim(python_version="3.12")
    .pip_install("fastapi>=0.115")
    .add_local_dir("app", "/root/app")  # code + weights.json; nothing else from this folder
)

app = modal.App("timbre-ml", image=image)


# Smallest container: the scorer is plain Python and takes milliseconds per request.
# No warm container is kept (min_containers=0), so idle time costs nothing; the first
# request after a quiet spell waits a second or two, which the app's background scoring absorbs.
# restrict_modal_access: the scorer never needs Modal's own API, so its containers can't call it.
@app.function(secrets=[modal.Secret.from_name("timbre-ml")], cpu=0.25, memory=256, min_containers=0, restrict_modal_access=True)
@modal.concurrent(max_inputs=20)
@modal.asgi_app()
def web():
    from app.main import app as fastapi_app

    return fastapi_app
