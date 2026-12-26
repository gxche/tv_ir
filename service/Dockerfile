FROM alpine:3.22
RUN apk add --no-cache python3 py3-pyserial
COPY tv_remote.py /tv_remote.py
CMD ["python3", "-u", "/tv_remote.py"]
