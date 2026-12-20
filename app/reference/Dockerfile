FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
WORKDIR /workspace
RUN mkdir /data && chown node:node /data
COPY --chown=node:node . .
RUN chown node:node /workspace && chmod +x node_modules/@typescript/typescript-linux-x64/lib/tsc
USER node
RUN node bundle.ts
ENV DB_PATH=/data/tracker.sqlite CONTAINER=1 PORT=4311
HEALTHCHECK CMD node -e "fetch('http://127.0.0.1:4311/health').then(r=>process.exit(r.ok?0:1))"
CMD ["node","server.mjs"]
