FROM node:22-alpine
WORKDIR /app
COPY server.js sprites.json ./
COPY public ./public
COPY data/people.example.json ./people.example.json
ENV HOST=0.0.0.0 PORT=3000 DATA_DIR=/data
VOLUME /data
EXPOSE 3000
# first start: create the player list from the example, then run
CMD ["sh", "-c", "[ -f /data/people.json ] || cp /app/people.example.json /data/people.json; exec node server.js"]
