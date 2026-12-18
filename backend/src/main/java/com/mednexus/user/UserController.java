package com.mednexus.user;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/users")
@PreAuthorize("hasAnyRole('SUPER_ADMIN','INSTITUTION_ADMIN')")
@RequiredArgsConstructor
public class UserController {

    private final UserService service;

    @GetMapping
    public List<UserDto.Response> list(@RequestParam(required = false) Long institutionId) {
        return service.list(institutionId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserDto.Response create(@Valid @RequestBody UserDto.CreateRequest req) {
        return service.create(req);
    }

    @PutMapping("/{id}")
    public UserDto.Response update(@PathVariable Long id, @Valid @RequestBody UserDto.UpdateRequest req) {
        return service.update(id, req);
    }

    @PatchMapping("/{id}/active")
    public UserDto.Response setActive(@PathVariable Long id, @RequestParam boolean value) {
        return service.setActive(id, value);
    }

    @PatchMapping("/{id}/password")
    public void resetPassword(@PathVariable Long id, @Valid @RequestBody UserDto.PasswordRequest req) {
        service.resetPassword(id, req.newPassword());
    }
}