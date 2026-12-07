; Rose Paddle — original game for the Rose Street PC. CC0.
; Left and right arrows (or A and D). Esc quits.
org 100h
bits 16

start:
    mov ax, 0003h
    int 10h
    mov ah, 01h
    mov cx, 2000h
    int 10h
    mov byte [px], 36
    mov byte [bx_], 40
    mov byte [by], 8
    mov byte [dx_], 1
    mov byte [vy], 1
    mov word [score], 0
.loop:
    call wait1
    call keys
    cmp byte [quitf], 1
    je quit
    call move
    jmp .loop
quit:
    mov ax, 0003h
    int 10h
    int 20h

keys:
    mov ah, 01h
    int 16h
    jz .done
    xor ah, ah
    int 16h
    cmp al, 1Bh
    je .esc
    cmp ah, 4Bh
    je .left
    cmp al, 'a'
    je .left
    cmp al, 'A'
    je .left
    cmp ah, 4Dh
    je .right
    cmp al, 'd'
    je .right
    cmp al, 'D'
    je .right
.done:
    ret
.esc:
    mov byte [quitf], 1
    ret
.left:
    cmp byte [px], 2
    jbe .done
    mov al, [px]
    mov ah, 22
    mov bl, ' '
    call put
    dec byte [px]
    ret
.right:
    cmp byte [px], 68
    jae .done
    mov al, [px]
    add al, 8
    mov ah, 22
    mov bl, ' '
    call put
    inc byte [px]
    ret

move:
    mov al, [bx_]
    mov ah, [by]
    mov bl, ' '
    call put
    mov al, [bx_]
    add al, [dx_]
    mov ah, [by]
    add ah, [vy]
    cmp al, 1
    ja .xhi
    mov byte [dx_], 1
    mov al, 2
.xhi:
    cmp al, 78
    jb .y
    mov byte [dx_], -1
    mov al, 77
.y:
    cmp ah, 1
    ja .bot
    mov byte [vy], 1
    mov ah, 2
.bot:
    cmp ah, 22
    jb .draw
    ; paddle row
    mov ah, 21
    mov byte [vy], -1
    mov cl, [px]
    cmp al, cl
    jb .miss
    add cl, 8
    cmp al, cl
    ja .miss
    inc word [score]
    jmp .draw
.miss:
    mov dx, miss
    mov ah, 09h
    int 21h
    xor ah, ah
    int 16h
    cmp al, 1Bh
    je .setquit
    jmp start
.setquit:
    mov byte [quitf], 1
    ret
.draw:
    mov [bx_], al
    mov [by], ah
    mov bl, 'O'
    call put
    ; paddle
    mov cl, 9
    mov al, [px]
.p:
    mov ah, 22
    mov bl, 0DBh
    call put
    inc al
    dec cl
    jnz .p
    ret

; AL=x AH=y BL=char
put:
    push ax
    push bx
    push cx
    mov dl, al
    mov dh, ah
    mov ah, 02h
    mov bh, 0
    int 10h
    mov ah, 09h
    mov al, bl
    mov bh, 0
    mov bl, 0Eh
    mov cx, 1
    int 10h
    pop cx
    pop bx
    pop ax
    ret

wait1:
    mov ah, 00h
    int 1Ah
    mov bx, dx
.w:
    mov ah, 00h
    int 1Ah
    sub dx, bx
    cmp dx, 1
    jb .w
    ret

miss db 13, 10, 'Rose Paddle — missed. Any key plays again, Esc quits.$'
px db 36
bx_ db 40
by db 8
dx_ db 1
vy db 1
score dw 0
quitf db 0
