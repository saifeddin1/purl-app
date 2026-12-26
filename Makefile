# Purl in Docker, at http://localhost:3002. The data stays in the "purl" volume.
# Settings such as DEMO_EMAIL and DEMO_PASSWORD go in .env.docker, which git ignores. "make refresh" applies them.
RUN = docker run -d --init --name purl -p 3002:3001 -v purl:/data $(if $(wildcard .env.docker),--env-file .env.docker) purl

.PHONY: up down restart build refresh

# The first time, this also builds the image and makes the container.
up:
	@docker image inspect purl >/dev/null 2>&1 || $(MAKE) build
	@docker container inspect purl >/dev/null 2>&1 && docker start purl || $(RUN)

down:
	docker stop purl

restart:
	docker restart purl

build:
	docker build -t purl .

# After a code change: build again and replace the container.
refresh: build
	-docker rm -f purl
	$(RUN)
