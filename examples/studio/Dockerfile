FROM node:24-alpine
WORKDIR /service
COPY package.json ./
COPY node_modules ./node_modules
RUN mkdir /data && chown node:node /data
COPY api.ts server.ts ./
COPY public ./public
RUN chmod -R a+rX /service
USER node
ENV DB_PATH=/data/studio.sqlite HOST=0.0.0.0
EXPOSE 3000
HEALTHCHECK CMD node -e "fetch('http://127.0.0.1:3000/api/slots').then(r=>process.exit(r.ok?0:1))"
CMD ["node","server.ts"]
