"""A small, fixed operation for the SparkACEHarness StructuredSkillExecutor."""
import sys, json, os, subprocess, time, hashlib
from pathlib import Path

def main(req):
    root=Path.cwd()
    if req["operation"]!="classify" or Path(req["directory"]).resolve()!=root:
        raise ValueError("Operation outside the current workspace")
    p=req["parameters"]
    if set(p)!={"prompt","grammar","count","cfg"}:
        raise ValueError("Unexpected parameters")
    n=p["count"]
    if type(n)!=int or not 1<=n<=32 or len(p["prompt"])>12000 or len(p["grammar"])>512:
        raise ValueError("Batch outside bounds")
    c=p["cfg"]
    for key,maximum in (("threads",96),("ctx",8192),("micro",256),("timeout",7200)):
        if type(c[key])!=int or not 1<=c[key]<=maximum: raise ValueError("Invalid limits")
    if c["device"] not in ("cpu","gpu"): raise ValueError("Invalid device")
    exe=Path(os.environ["TG_BIN"]).resolve(strict=True)
    model=Path(os.environ["TG_MODEL"]).resolve(strict=True)
    reads=[str(x) for x in (exe,model)]
    for name in reads:
        if name not in req["authorized_reads"]: return {"needs_read":name}
    files=[root/name for name in ["prompt.txt","format.gbnf","codes.txt","runtime.log"]]
    plan={"writes":list(map(str,files)),"mutates":[],"inputs":reads,
          "snapshot":[[x.stat().st_size,str(x.stat().st_mtime_ns)] for x in (exe,model)],
          "params":hashlib.sha256(json.dumps(p,sort_keys=True).encode()).hexdigest()}
    if req["command"]=="prepare": return {"prepared":plan}
    if req["command"]!="execute" or req["prepared"]!=plan: raise ValueError("Input changed")
    for f,value in zip(files,(p["prompt"],p["grammar"])):
        with f.open("x",encoding="utf-8",newline="\n") as stream: stream.write(value)
    args=["--offline","-t",str(c["threads"]),"-c",str(c["ctx"]),"-b",str(c["micro"]*2),
          "-ub",str(c["micro"]),"-n",str(6*n+8),"--temp","0","--seed","73",
          "--no-warmup","--no-conversation","--simple-io","--color","off","--no-display-prompt",
          "-ngl","99" if c["device"]=="gpu" else "0","-f","prompt.txt","--grammar-file","format.gbnf"]
    if c["device"]=="cpu": args+=["--no-repack","-fa","off"]
    ts=time.perf_counter()
    with files[2].open("xb") as out,files[3].open("xb") as log:
        try:
            done=subprocess.run([str(exe),"-m",str(model),*args],timeout=c["timeout"],
                                stdin=subprocess.DEVNULL,stdout=out,stderr=log)
        except subprocess.TimeoutExpired:
            raise RuntimeError("Spark timeout") from None
    elapsed=round((time.perf_counter()-ts)*1000)
    if done.returncode: raise RuntimeError("Spark exit "+str(done.returncode))
    if files[2].stat().st_size>2000: raise RuntimeError("Oversize response")
    printout=files[2].read_text(encoding="utf-8")
    return {"text":printout,"ms":elapsed,"args":args,"prompt_sha256":hashlib.sha256(files[0].read_bytes()).hexdigest(),
            "log_sha256":hashlib.sha256(files[3].read_bytes()).hexdigest()}
try:
    print(json.dumps(main(json.load(sys.stdin))))
except Exception as exc:
    sys.exit(str(exc)[:200])
