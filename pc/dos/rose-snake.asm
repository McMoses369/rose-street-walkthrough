; Rose Snake — original game for the Rose Street PC. CC0.
; Text-mode snake. Arrows or WASD. Esc quits to DOS.
org 100h
bits 16

start:
    mov ax, 0003h
    int 10h
    mov ah, 01h
    mov cx, 2000h
    int 10h
    mov byte [dir], 1
    mov word [len], 5
    mov word [head], 4
    mov di, body
    mov ax, 0C28h          ; y=12, x=40
    mov cx, 5
.seed:
    stosw
    inc al
    loop .seed
    call place_food
    call draw_all
.loop:
    call wait2
    call readkey
    call step
    cmp byte [dead], 0
    je .loop
    mov dx, over
    mov ah, 09h
    int 21h
    mov ah, 00h
    int 16h
    cmp al, 1Bh
    je quit
    jmp start
quit:
    mov ax, 0003h
    int 10h
    int 20h

; step the snake one cell
step:
    mov bx, [head]
    shl bx, 1
    mov ax, [body+bx]
    mov bl, [dir]
    cmp bl, 0
    jne .nr
    dec ah
    jmp .moved
.nr:
    cmp bl, 1
    jne .nd
    inc al
    jmp .moved
.nd:
    cmp bl, 2
    jne .nl
    inc ah
    jmp .moved
.nl:
    dec al
.moved:
    cmp al, 1
    jb die
    cmp al, 78
    ja die
    cmp ah, 1
    jb die
    cmp ah, 23
    ja die
    call hits_body
    jc die
    mov bx, [head]
    inc bx
    cmp bx, 200
    jb .nowrap
    xor bx, bx
.nowrap:
    mov [head], bx
    shl bx, 1
    mov [body+bx], ax
    cmp al, [food]
    jne .nibble
    cmp ah, [food+1]
    jne .nibble
    inc word [len]
    call place_food
    call putcell
    ret
.nibble:
    call erase_tail
    call putcell
    ret
die:
    mov byte [dead], 1
    ret

erase_tail:
    mov ax, [len]
    mov bx, [head]
    sub bx, ax
    jns .ok
    add bx, 200
.ok:
    shl bx, 1
    mov ax, [body+bx]
    mov bl, ' '
    call putax
    ret

putcell:
    mov bx, [head]
    shl bx, 1
    mov ax, [body+bx]
    mov bl, 0DBh
    call putax
    ret

; AX = y:x  BL = char
putax:
    push ax
    push bx
    xor bh, bh
    mov dl, al
    mov dh, ah
    mov ah, 02h
    int 10h
    mov ah, 09h
    mov al, bl
    mov bh, 0
    mov bl, 0Ah
    mov cx, 1
    int 10h
    pop bx
    pop ax
    ret

hits_body:
    push ax
    mov cx, [len]
    mov bx, [head]
.scan:
    jcxz .clear
    shl bx, 1
    cmp ax, [body+bx]
    je .hit
    shr bx, 1
    dec bx
    jns .next
    add bx, 200
.next:
    dec cx
    jmp .scan
.hit:
    pop ax
    stc
    ret
.clear:
    pop ax
    clc
    ret

draw_all:
    mov cx, [len]
    mov bx, [head]
.d:
    jcxz .done
    push cx
    push bx
    shl bx, 1
    mov ax, [body+bx]
    mov bl, 0DBh
    call putax
    pop bx
    pop cx
    dec bx
    jns .n
    add bx, 200
.n:
    dec cx
    jmp .d
.done:
    mov ax, [food]
    mov bl, 04h          ; diamond-ish, actually a char
    mov bl, '*'
    call putax
    ret

place_food:
    mov ah, 00h
    int 1Ah
    mov al, dl
    xor ah, ah
    mov bl, 70
    div bl
    add ah, 4
    mov [food], ah
    mov al, dh
    xor ah, ah
    mov bl, 18
    div bl
    add ah, 3
    mov [food+1], ah
    mov ax, [food]
    mov bl, '*'
    call putax
    ret

readkey:
    mov ah, 01h
    int 16h
    jz .none
    mov ah, 00h
    int 16h
    cmp al, 1Bh
    je .esc
    cmp ah, 48h
    je .up
    cmp al, 'w'
    je .up
    cmp al, 'W'
    je .up
    cmp ah, 4Dh
    je .right
    cmp al, 'd'
    je .right
    cmp al, 'D'
    je .right
    cmp ah, 50h
    je .down
    cmp al, 's'
    je .down
    cmp al, 'S'
    je .down
    cmp ah, 4Bh
    je .left
    cmp al, 'a'
    je .left
    cmp al, 'A'
    je .left
.none:
    ret
.esc:
    mov byte [dead], 1
    mov al, 1Bh
    ; fall into quit by setting a flag the main loop checks via dead + key
    mov byte [quitnow], 1
    ret
.up:
    cmp byte [dir], 2
    je .none
    mov byte [dir], 0
    ret
.right:
    cmp byte [dir], 3
    je .none
    mov byte [dir], 1
    ret
.down:
    cmp byte [dir], 0
    je .none
    mov byte [dir], 2
    ret
.left:
    cmp byte [dir], 1
    je .none
    mov byte [dir], 3
    ret

wait2:
    mov ah, 00h
    int 1Ah
    mov bx, dx
.w:
    mov ah, 00h
    int 1Ah
    mov ax, dx
    sub ax, bx
    cmp ax, 2
    jb .w
    ret

over db 'Rose Snake  —  you crashed. Enter plays again, Esc quits.$'
dir db 1
len dw 5
head dw 4
dead db 0
quitnow db 0
food dw 0
body times 400 db 0
