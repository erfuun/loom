#!/bin/sh
set -eu
id=$(docker run -d "${1:-loom-studio:local}")
trap 'docker rm -f "$id" >/dev/null' EXIT
for phase in reserve verify; do
  sleep 2
  docker exec "$id" node --input-type=module -e '
    const api="http://127.0.0.1:3000/api/"
    const [first]=await (await fetch(api+"slots")).json()
    if(process.argv[1]==="reserve"){
      const result=await fetch(api+"bookings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({slot:first.slot})})
      if(result.status!==201) throw Error("Reservation failed")
    } else if(first.available) throw Error("Lost reservation")
  ' "$phase" || { docker logs "$id"; exit 1; }
  if [ "$phase" = reserve ]; then docker restart -t 2 "$id" >/dev/null; fi
done
echo 'Booking persisted after restart'
