import random, subprocess, json, os, sys
from remotezip import RemoteZip
url = subprocess.check_output(["curl","-s","-o","/dev/null","-w","%{redirect_url}","https://www.kaggle.com/api/v1/datasets/download/mohammedabdeldayem/the-fake-or-real-dataset?dataset_version_number=2"]).decode().strip()
assert url.startswith("https://storage.googleapis.com"), url[:100]
random.seed(42)
out="/tmp/kaggle/dataset"; manifest=[]
with RemoteZip(url) as z:
    names=[n for n in z.namelist() if n.startswith("for-2sec/for-2seconds/") and n.endswith(".wav")]
    print("2sec files", len(names), flush=True)
    for split,n in (("training",400),("testing",100)):
        for label in ("real","fake"):
            pool=sorted(x for x in names if f"/{split}/{label}/" in x)
            print(split,label,len(pool),flush=True)
            for k,src in enumerate(random.sample(pool,n)):
                d=f"{out}/{split}/{label}"; os.makedirs(d,exist_ok=True)
                dest=f"{d}/{label}_{k:04d}.wav"
                if not os.path.exists(dest):
                    open(dest,"wb").write(z.read(src))
                manifest.append({"file":dest,"label":label,"split":split,"source":os.path.basename(src)})
            print("done",split,label,flush=True)
json.dump(manifest,open("/tmp/kaggle/manifest.json","w"))
print("OK",len(manifest))
